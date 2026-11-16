import type {
  Budget,
  Category,
  CurrencyCode,
  ExchangeRates,
  IncomeEvent,
  MinorUnits,
  MonthKey,
  RolloverMode,
  Transaction,
} from '@/types/models';
import { daysLeft, monthProgress, shiftMonth } from '@/utils/dates';
import { convertMinor } from '@/utils/money';

export type BudgetStatus = 'healthy' | 'caution' | 'over';

export function statusFor(utilization: number): BudgetStatus {
  if (utilization >= 1) return 'over';
  if (utilization >= 0.8) return 'caution';
  return 'healthy';
}

/**
 * Returns the budget in force for `monthKey`: an explicit one if set, otherwise
 * the most recent earlier month's budget carried forward, otherwise an empty one.
 */
export function resolveBudget(
  budgets: Record<string, Budget>,
  monthKey: MonthKey,
  fallbackCurrency: CurrencyCode,
): Budget {
  const exact = budgets[monthKey];
  if (exact) return exact;
  let best: Budget | undefined;
  for (const key in budgets) {
    if (key < monthKey && (!best || key > best.monthKey)) best = budgets[key];
  }
  if (best) return { ...best, monthKey, categoryLimits: { ...best.categoryLimits } };
  return { monthKey, currency: fallbackCurrency, masterLimit: 0, categoryLimits: {} };
}

export interface CategorySummary {
  category: Category;
  limit: MinorUnits | null;
  spent: MinorUnits;
  /** spent / limit, or null when the category has no cap. */
  utilization: number | null;
  /** This category's fraction of the month's total spending. */
  share: number;
  status: BudgetStatus;
}

export interface MonthSummary {
  monthKey: MonthKey;
  /** Everything below is denominated in this currency (the budget currency). */
  currency: CurrencyCode;
  masterLimit: MinorUnits;
  extraToBudget: MinorUnits;
  extraToSavings: MinorUnits;
  extraIncomeTotal: MinorUnits;
  /** Rolled over from last month: positive = leftover, negative = overspend deducted. */
  carriedIn: MinorUnits;
  rollover: RolloverMode;
  /** master + extra-to-budget + carriedIn. */
  effectiveLimit: MinorUnits;
  spent: MinorUnits;
  remaining: MinorUnits;
  utilization: number;
  status: BudgetStatus;
  /** Spending expected by now if spent evenly across the month. */
  expectedByNow: MinorUnits;
  /** Positive = ahead of pace (overspending), negative = under pace. */
  paceDelta: MinorUnits;
  /**
   * Today's budget: what was left at the start of today, spread evenly over
   * the remaining days (today included). Only meaningful for the current month.
   */
  dailyAllowance: MinorUnits;
  /** Expenses dated today (local time), in the budget currency. */
  spentToday: MinorUnits;
  /** dailyAllowance − spentToday; negative once today's budget is exceeded. */
  leftToday: MinorUnits;
  /** Daily budget from tomorrow if nothing more is spent today. */
  tomorrowAllowance: MinorUnits;
  daysLeft: number;
  /** Sum of all category caps, to show how much of the master limit is assigned. */
  allocatedToCategories: MinorUnits;
  categories: CategorySummary[];
  /** Transactions skipped because no FX rate was available for them. */
  unconvertedCount: number;
}

interface SummaryInput {
  monthKey: MonthKey;
  budget: Budget;
  transactions: readonly Transaction[];
  incomeEvents: readonly IncomeEvent[];
  categories: readonly Category[];
  rates: ExchangeRates;
  now?: Date;
  /** Amount rolled in from the previous month, in the budget currency. */
  carriedIn?: MinorUnits;
}

export function computeMonthSummary({
  monthKey,
  budget,
  transactions,
  incomeEvents,
  categories,
  rates,
  now = new Date(),
  carriedIn = 0,
}: SummaryInput): MonthSummary {
  const currency = budget.currency;
  let unconvertedCount = 0;
  let spent = 0;
  let spentToday = 0;
  const todayKey = now.toDateString();
  const spentByCategory = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.monthKey !== monthKey || tx.type !== 'expense') continue;
    const value = convertMinor(tx.amount, tx.currency, currency, rates);
    if (value === null) {
      unconvertedCount += 1;
      continue;
    }
    spent += value;
    if (new Date(tx.occurredAt).toDateString() === todayKey) spentToday += value;
    if (tx.categoryId) {
      spentByCategory.set(tx.categoryId, (spentByCategory.get(tx.categoryId) ?? 0) + value);
    }
  }

  let extraToBudget = 0;
  let extraToSavings = 0;
  for (const ev of incomeEvents) {
    if (ev.monthKey !== monthKey) continue;
    const toBudget = convertMinor(ev.allocation.toBudget, ev.allocation.currency, currency, rates);
    const toSavings = convertMinor(ev.allocation.toSavings, ev.allocation.currency, currency, rates);
    if (toBudget === null || toSavings === null) {
      unconvertedCount += 1;
      continue;
    }
    extraToBudget += toBudget;
    extraToSavings += toSavings;
  }

  const effectiveLimit = budget.masterLimit + extraToBudget + carriedIn;
  const remaining = effectiveLimit - spent;
  const utilization = effectiveLimit > 0 ? spent / effectiveLimit : spent > 0 ? 1 : 0;

  const progress = monthProgress(monthKey, now);
  const expectedByNow = Math.round(effectiveLimit * progress);
  const left = daysLeft(monthKey, now);
  // Budget for today is fixed at the start of the day, so spending today
  // reduces what's left today rather than shrinking today's allowance.
  const remainingAtStartOfDay = remaining + spentToday;
  const dailyAllowance = left > 0 ? Math.max(0, Math.floor(remainingAtStartOfDay / left)) : 0;
  const tomorrowAllowance = left > 1 ? Math.max(0, Math.floor(remaining / (left - 1))) : 0;

  let allocatedToCategories = 0;
  const categorySummaries: CategorySummary[] = [];
  for (const category of categories) {
    const catSpent = spentByCategory.get(category.id) ?? 0;
    const limit = budget.categoryLimits[category.id] ?? null;
    if (limit !== null) allocatedToCategories += limit;
    // Archived categories only appear if they still carry spend this month.
    if (category.archived && catSpent === 0) continue;
    const catUtil = limit !== null && limit > 0 ? catSpent / limit : limit === 0 && catSpent > 0 ? 1 : null;
    categorySummaries.push({
      category,
      limit,
      spent: catSpent,
      utilization: catUtil,
      share: spent > 0 ? catSpent / spent : 0,
      status: catUtil === null ? 'healthy' : statusFor(catUtil),
    });
  }
  categorySummaries.sort((a, b) => b.spent - a.spent || a.category.name.localeCompare(b.category.name));

  return {
    monthKey,
    currency,
    masterLimit: budget.masterLimit,
    extraToBudget,
    extraToSavings,
    extraIncomeTotal: extraToBudget + extraToSavings,
    carriedIn,
    rollover: budget.rollover ?? 'reset',
    effectiveLimit,
    spent,
    remaining,
    utilization,
    status: statusFor(utilization),
    expectedByNow,
    paceDelta: spent - expectedByNow,
    dailyAllowance,
    spentToday,
    leftToday: dailyAllowance - spentToday,
    tomorrowAllowance,
    daysLeft: left,
    allocatedToCategories,
    categories: categorySummaries,
    unconvertedCount,
  };
}

/**
 * How much of `prev`'s result rolls into a month using `mode`, converted into
 * `toCurrency`. Months that never had a budget roll nothing over, so an
 * unbudgeted past month can't drag the first real budget negative.
 */
export function rolloverAmount(
  prev: MonthSummary,
  mode: RolloverMode,
  toCurrency: CurrencyCode,
  rates: ExchangeRates,
): MinorUnits {
  if (mode === 'reset') return 0;
  const hadBudget = prev.masterLimit > 0 || prev.extraToBudget > 0 || prev.carriedIn !== 0;
  if (!hadBudget) return 0;
  const raw = mode === 'carryover' ? Math.max(0, prev.remaining) : prev.remaining;
  return convertMinor(raw, prev.currency, toCurrency, rates) ?? 0;
}

interface ChainInput extends Omit<SummaryInput, 'budget' | 'carriedIn'> {
  budgets: Record<string, Budget>;
  fallbackCurrency: CurrencyCode;
}

/**
 * Summary for `monthKey` with rollover applied. Each month is its own budget;
 * results are chained forward from the earliest month with any data, so a
 * month's carry-in reflects every earlier month's carry-over decisions.
 */
export function computeMonthSummaryWithRollover(input: ChainInput): MonthSummary {
  const { monthKey, budgets, fallbackCurrency, transactions, incomeEvents } = input;
  const target = resolveBudget(budgets, monthKey, fallbackCurrency);

  let earliest: string = monthKey;
  for (const key in budgets) if (key < earliest) earliest = key;
  for (const t of transactions) if (t.monthKey < earliest) earliest = t.monthKey;
  for (const e of incomeEvents) if (e.monthKey < earliest) earliest = e.monthKey;

  let carriedIn = 0;
  let prev: MonthSummary | null = null;
  for (let m = earliest as MonthKey; m < monthKey; m = shiftMonth(m, 1)) {
    const budget = resolveBudget(budgets, m, fallbackCurrency);
    carriedIn = prev ? rolloverAmount(prev, budget.rollover ?? 'reset', budget.currency, input.rates) : 0;
    prev = computeMonthSummary({ ...input, monthKey: m, budget, carriedIn });
  }
  carriedIn = prev ? rolloverAmount(prev, target.rollover ?? 'reset', target.currency, input.rates) : 0;
  return computeMonthSummary({ ...input, budget: target, carriedIn });
}

/**
 * Splits an income amount (already in budget currency) between budget and
 * savings. `budgetShare` is clamped to [0, 1]; the savings side absorbs rounding
 * so the two portions always sum exactly to `amount`.
 */
export function splitAllocation(amount: MinorUnits, budgetShare: number) {
  const share = Math.min(1, Math.max(0, budgetShare));
  const toBudget = Math.round(amount * share);
  return { toBudget, toSavings: amount - toBudget };
}
