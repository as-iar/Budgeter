import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { fetchRatesWithTimeout, ratesAreStale } from '@/services/exchangeRates';
import {
  CATEGORY_COLORS,
  DEFAULT_CATEGORIES,
  defaultSavingsPool,
  detectDeviceCurrency,
  LEGACY_CATEGORY_COLORS,
} from '@/store/defaults';
import { mmkvStateStorage } from '@/store/storage';
import type {
  Budget,
  Category,
  CurrencyCode,
  ExchangeRates,
  IncomeEvent,
  IncomeSource,
  MinorUnits,
  MonthKey,
  Preferences,
  RolloverMode,
  SavingsPool,
  Transaction,
} from '@/types/models';
import { resolveBudget, splitAllocation } from '@/utils/budgetMath';
import { monthKeyOf } from '@/utils/dates';
import { createId } from '@/utils/id';
import { convertMinor } from '@/utils/money';

export type Result<T = void> = { ok: true; value: T } | { ok: false; error: string };

const ok = <T,>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });

export type RatesStatus = 'idle' | 'loading' | 'error';

export interface NewCategoryInput {
  name: string;
  icon: string;
  color?: string;
  /** Optional cap applied to `monthKey` (and carried forward). */
  monthlyLimit?: MinorUnits | null;
  monthKey?: MonthKey;
}

export interface NewExpenseInput {
  amount: MinorUnits;
  currency: CurrencyCode;
  categoryId: string;
  note?: string;
  occurredAt?: string;
}

export interface NewIncomeInput {
  source: IncomeSource;
  label?: string;
  amount: MinorUnits;
  currency: CurrencyCode;
  occurredAt?: string;
  /** 1 = all to this month's budget, 0 = all to savings. */
  budgetShare: number;
  savingsPoolId: string | null;
}

interface PersistedState {
  categories: Category[];
  budgets: Record<string, Budget>;
  transactions: Transaction[];
  incomeEvents: IncomeEvent[];
  savingsPools: SavingsPool[];
  rates: ExchangeRates;
  preferences: Preferences;
}

interface TransientState {
  ratesStatus: RatesStatus;
  ratesError: string | null;
  hasHydrated: boolean;
}

interface Actions {
  // Budgets
  getBudget: (monthKey: MonthKey) => Budget;
  setMasterLimit: (monthKey: MonthKey, amount: MinorUnits) => void;
  /** How this month (and later months that inherit it) treats last month's result. */
  setRollover: (monthKey: MonthKey, mode: RolloverMode) => void;
  setCategoryLimit: (monthKey: MonthKey, categoryId: string, amount: MinorUnits | null) => void;
  setBudgetCurrency: (monthKey: MonthKey, currency: CurrencyCode, convertLimits: boolean) => Result;

  // Categories
  addCategory: (input: NewCategoryInput) => Result<string>;
  updateCategory: (id: string, patch: Partial<Pick<Category, 'name' | 'icon' | 'color'>>) => Result;
  setCategoryArchived: (id: string, archived: boolean) => void;
  /** Hard-deletes a custom category with no history; otherwise archives it. */
  removeCategory: (id: string) => 'deleted' | 'archived';

  // Transactions
  addExpense: (input: NewExpenseInput) => Result<string>;
  updateExpense: (id: string, patch: Partial<NewExpenseInput>) => Result;
  deleteTransaction: (id: string) => void;

  // Extra income
  addIncome: (input: NewIncomeInput) => Result<string>;
  deleteIncome: (incomeEventId: string) => void;

  // Savings
  addSavingsPool: (name: string, icon: string, color: string, target?: MinorUnits | null) => string;
  removeSavingsPool: (id: string) => Result;

  // Currency & prefs
  refreshRates: (force?: boolean) => Promise<void>;
  setPreference: <K extends keyof Preferences>(key: K, value: Preferences[K]) => void;
}

export type BudgetState = PersistedState & TransientState & Actions;

const deviceCurrency = detectDeviceCurrency();

const initialState: PersistedState = {
  categories: DEFAULT_CATEGORIES,
  budgets: {},
  transactions: [],
  incomeEvents: [],
  savingsPools: [defaultSavingsPool(deviceCurrency)],
  rates: { base: 'USD', rates: { USD: 1 }, updatedAt: null },
  preferences: {
    displayCurrency: deviceCurrency,
    entryCurrency: deviceCurrency,
    theme: 'system',
    reduceTransparency: false,
    haptics: true,
    heroView: 'month',
  },
};

function normaliseName(name: string) {
  return name.trim().replace(/\s+/g, ' ');
}

export const useBudgetStore = create<BudgetState>()(
  persist(
    (set, get) => {
      /** Writes a budget for `monthKey`, materialising the carried-forward one first. */
      const editBudget = (monthKey: MonthKey, edit: (b: Budget) => Budget) =>
        set((s) => {
          const current = resolveBudget(s.budgets, monthKey, s.preferences.displayCurrency);
          return { budgets: { ...s.budgets, [monthKey]: edit(current) } };
        });

      return {
        ...initialState,
        ratesStatus: 'idle',
        ratesError: null,
        hasHydrated: false,

        // ---------------------------------------------------------------- Budgets
        getBudget: (monthKey) => resolveBudget(get().budgets, monthKey, get().preferences.displayCurrency),

        setMasterLimit: (monthKey, amount) =>
          editBudget(monthKey, (b) => ({ ...b, masterLimit: Math.max(0, Math.round(amount)) })),

        setRollover: (monthKey, mode) => editBudget(monthKey, (b) => ({ ...b, rollover: mode })),

        setCategoryLimit: (monthKey, categoryId, amount) =>
          editBudget(monthKey, (b) => {
            const categoryLimits = { ...b.categoryLimits };
            if (amount === null) delete categoryLimits[categoryId];
            else categoryLimits[categoryId] = Math.max(0, Math.round(amount));
            return { ...b, categoryLimits };
          }),

        setBudgetCurrency: (monthKey, currency, convertLimits) => {
          const { rates } = get();
          const current = get().getBudget(monthKey);
          if (current.currency === currency) return ok(undefined);
          if (!convertLimits) {
            editBudget(monthKey, (b) => ({ ...b, currency }));
            return ok(undefined);
          }
          const conv = (v: MinorUnits) => convertMinor(v, current.currency, currency, rates);
          const master = conv(current.masterLimit);
          if (master === null) return fail(`No exchange rate for ${current.currency} → ${currency} yet.`);
          const categoryLimits: Record<string, MinorUnits> = {};
          for (const [id, v] of Object.entries(current.categoryLimits)) categoryLimits[id] = conv(v) ?? 0;
          editBudget(monthKey, (b) => ({ ...b, currency, masterLimit: master, categoryLimits }));
          return ok(undefined);
        },

        // ------------------------------------------------------------- Categories
        addCategory: ({ name, icon, color, monthlyLimit, monthKey }) => {
          const clean = normaliseName(name);
          if (!clean) return fail('Give the category a name.');
          if (clean.length > 32) return fail('Keep names under 32 characters.');
          const clash = get().categories.find((c) => c.name.toLowerCase() === clean.toLowerCase());
          if (clash && !clash.archived) return fail(`"${clash.name}" already exists.`);
          if (clash?.archived) {
            // Re-adding an archived name restores it instead of duplicating history.
            set((s) => ({
              categories: s.categories.map((c) =>
                c.id === clash.id ? { ...c, archived: false, icon, color: color ?? c.color } : c,
              ),
            }));
            if (monthlyLimit != null && monthKey) get().setCategoryLimit(monthKey, clash.id, monthlyLimit);
            return ok(clash.id);
          }
          const id = createId('cat');
          const palette = CATEGORY_COLORS;
          const category: Category = {
            id,
            name: clean,
            icon: icon || '🏷️',
            color: color ?? palette[get().categories.length % palette.length]!,
            isCustom: true,
            archived: false,
            createdAt: new Date().toISOString(),
          };
          set((s) => ({ categories: [...s.categories, category] }));
          if (monthlyLimit != null && monthKey) get().setCategoryLimit(monthKey, id, monthlyLimit);
          return ok(id);
        },

        updateCategory: (id, patch) => {
          if (patch.name !== undefined) {
            const clean = normaliseName(patch.name);
            if (!clean) return fail('Name cannot be empty.');
            const clash = get().categories.find(
              (c) => c.id !== id && !c.archived && c.name.toLowerCase() === clean.toLowerCase(),
            );
            if (clash) return fail(`"${clash.name}" already exists.`);
            patch = { ...patch, name: clean };
          }
          set((s) => ({ categories: s.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
          return ok(undefined);
        },

        setCategoryArchived: (id, archived) =>
          set((s) => ({ categories: s.categories.map((c) => (c.id === id ? { ...c, archived } : c)) })),

        removeCategory: (id) => {
          const { categories, transactions } = get();
          const cat = categories.find((c) => c.id === id);
          const inUse = transactions.some((t) => t.categoryId === id);
          if (cat?.isCustom && !inUse) {
            set((s) => ({
              categories: s.categories.filter((c) => c.id !== id),
              budgets: Object.fromEntries(
                Object.entries(s.budgets).map(([k, b]) => {
                  const { [id]: _removed, ...rest } = b.categoryLimits;
                  return [k, { ...b, categoryLimits: rest }];
                }),
              ),
            }));
            return 'deleted';
          }
          get().setCategoryArchived(id, true);
          return 'archived';
        },

        // ----------------------------------------------------------- Transactions
        addExpense: ({ amount, currency, categoryId, note = '', occurredAt }) => {
          if (!Number.isInteger(amount) || amount <= 0) return fail('Enter an amount above zero.');
          if (!get().categories.some((c) => c.id === categoryId)) return fail('Pick a category.');
          const when = occurredAt ?? new Date().toISOString();
          const tx: Transaction = {
            id: createId('tx'),
            type: 'expense',
            amount,
            currency,
            categoryId,
            note: note.trim(),
            occurredAt: when,
            monthKey: monthKeyOf(new Date(when)),
            incomeEventId: null,
          };
          set((s) => ({
            transactions: [tx, ...s.transactions],
            preferences: { ...s.preferences, entryCurrency: currency },
          }));
          return ok(tx.id);
        },

        updateExpense: (id, patch) => {
          const tx = get().transactions.find((t) => t.id === id);
          if (!tx || tx.type !== 'expense') return fail('Transaction not found.');
          if (patch.amount !== undefined && (!Number.isInteger(patch.amount) || patch.amount <= 0))
            return fail('Enter an amount above zero.');
          const occurredAt = patch.occurredAt ?? tx.occurredAt;
          const next: Transaction = {
            ...tx,
            amount: patch.amount ?? tx.amount,
            currency: patch.currency ?? tx.currency,
            categoryId: patch.categoryId ?? tx.categoryId,
            note: patch.note?.trim() ?? tx.note,
            occurredAt,
            monthKey: monthKeyOf(new Date(occurredAt)),
          };
          set((s) => ({ transactions: s.transactions.map((t) => (t.id === id ? next : t)) }));
          return ok(undefined);
        },

        deleteTransaction: (id) => {
          const tx = get().transactions.find((t) => t.id === id);
          if (!tx) return;
          if (tx.incomeEventId) {
            get().deleteIncome(tx.incomeEventId);
            return;
          }
          set((s) => ({ transactions: s.transactions.filter((t) => t.id !== id) }));
        },

        // ----------------------------------------------------------- Extra income
        addIncome: ({ source, label, amount, currency, occurredAt, budgetShare, savingsPoolId }) => {
          if (!Number.isInteger(amount) || amount <= 0) return fail('Enter an amount above zero.');
          const state = get();
          const when = occurredAt ?? new Date().toISOString();
          const monthKey = monthKeyOf(new Date(when));
          const budget = state.getBudget(monthKey);

          const inBudgetCurrency = convertMinor(amount, currency, budget.currency, state.rates);
          if (inBudgetCurrency === null)
            return fail(`No exchange rate for ${currency} → ${budget.currency}. Refresh rates and try again.`);

          const { toBudget, toSavings } = splitAllocation(inBudgetCurrency, budgetShare);
          let savingsCredited = 0;
          let pool: SavingsPool | undefined;
          if (toSavings > 0) {
            pool = state.savingsPools.find((p) => p.id === savingsPoolId);
            if (!pool) return fail('Choose a savings pool for the saved portion.');
            const credited = convertMinor(toSavings, budget.currency, pool.currency, state.rates);
            if (credited === null) return fail(`No exchange rate for ${budget.currency} → ${pool.currency}.`);
            savingsCredited = credited;
          }

          const event: IncomeEvent = {
            id: createId('inc'),
            source,
            label: label?.trim() || source,
            amount,
            currency,
            occurredAt: when,
            monthKey,
            allocation: {
              currency: budget.currency,
              toBudget,
              toSavings,
              savingsPoolId: pool?.id ?? null,
              savingsCredited,
            },
          };
          const tx: Transaction = {
            id: createId('tx'),
            type: 'income',
            amount,
            currency,
            categoryId: null,
            note: event.label,
            occurredAt: when,
            monthKey,
            incomeEventId: event.id,
          };
          set((s) => ({
            incomeEvents: [event, ...s.incomeEvents],
            transactions: [tx, ...s.transactions],
            savingsPools: pool
              ? s.savingsPools.map((p) => (p.id === pool.id ? { ...p, balance: p.balance + savingsCredited } : p))
              : s.savingsPools,
          }));
          return ok(event.id);
        },

        deleteIncome: (incomeEventId) => {
          const ev = get().incomeEvents.find((e) => e.id === incomeEventId);
          if (!ev) return;
          const { savingsPoolId, savingsCredited } = ev.allocation;
          set((s) => ({
            incomeEvents: s.incomeEvents.filter((e) => e.id !== incomeEventId),
            transactions: s.transactions.filter((t) => t.incomeEventId !== incomeEventId),
            savingsPools: s.savingsPools.map((p) =>
              p.id === savingsPoolId ? { ...p, balance: p.balance - savingsCredited } : p,
            ),
          }));
        },

        // ---------------------------------------------------------------- Savings
        addSavingsPool: (name, icon, color, target = null) => {
          const id = createId('pool');
          const pool: SavingsPool = {
            id,
            name: normaliseName(name) || 'Savings',
            icon,
            color,
            currency: get().preferences.displayCurrency,
            balance: 0,
            target,
          };
          set((s) => ({ savingsPools: [...s.savingsPools, pool] }));
          return id;
        },

        removeSavingsPool: (id) => {
          const { savingsPools, incomeEvents } = get();
          if (savingsPools.length <= 1) return fail('Keep at least one savings pool.');
          if (incomeEvents.some((e) => e.allocation.savingsPoolId === id))
            return fail('This pool has income allocated to it. Remove that income first.');
          set((s) => ({ savingsPools: s.savingsPools.filter((p) => p.id !== id) }));
          return ok(undefined);
        },

        // -------------------------------------------------------- Currency & prefs
        refreshRates: async (force = false) => {
          const { rates, ratesStatus } = get();
          if (ratesStatus === 'loading') return;
          if (!force && !ratesAreStale(rates)) return;
          set({ ratesStatus: 'loading', ratesError: null });
          try {
            const next = await fetchRatesWithTimeout('USD');
            set({ rates: next, ratesStatus: 'idle' });
          } catch (e) {
            // Keep the last good rates; just surface the failure.
            set({ ratesStatus: 'error', ratesError: e instanceof Error ? e.message : 'Could not update rates' });
          }
        },

        setPreference: (key, value) => set((s) => ({ preferences: { ...s.preferences, [key]: value } })),
      };
    },
    {
      name: 'budgeter-store',
      version: 2,
      migrate: (persisted, version) => {
        const state = persisted as PersistedState;
        if (version < 2) {
          // v2 swapped the neon palette for muted tones; remap stored colours.
          const remap = (c: string) => {
            const i = LEGACY_CATEGORY_COLORS.indexOf(c.toUpperCase() as (typeof LEGACY_CATEGORY_COLORS)[number]);
            return i === -1 ? c : CATEGORY_COLORS[i]!;
          };
          state.categories = state.categories.map((c) => ({ ...c, color: remap(c.color) }));
          state.savingsPools = state.savingsPools.map((p) => ({ ...p, color: remap(p.color) }));
        }
        return state;
      },
      storage: createJSONStorage(() => mmkvStateStorage),
      partialize: (s): PersistedState => ({
        categories: s.categories,
        budgets: s.budgets,
        transactions: s.transactions,
        incomeEvents: s.incomeEvents,
        savingsPools: s.savingsPools,
        rates: s.rates,
        preferences: s.preferences,
      }),
      onRehydrateStorage: () => () => {
        useBudgetStore.setState({ hasHydrated: true });
      },
    },
  ),
);
