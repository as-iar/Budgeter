/**
 * Domain models.
 *
 * Money is always stored as an integer count of the currency's minor unit
 * (cents, pence, fils…) alongside its ISO 4217 code. Floats only appear at the
 * UI boundary (parsing input / formatting output), never in stored state.
 */

/** ISO 4217 currency code, e.g. "USD", "INR", "JPY". */
export type CurrencyCode = string;

/** Calendar month key in the form "YYYY-MM". */
export type MonthKey = `${number}-${string}`;

/** Integer amount in a currency's minor unit. */
export type MinorUnits = number;

export interface Currency {
  code: CurrencyCode;
  name: string;
  symbol: string;
  /** Number of minor-unit digits (USD 2, JPY 0, KWD 3). */
  decimals: number;
  flag: string;
}

export interface Money {
  amount: MinorUnits;
  currency: CurrencyCode;
}

export interface Category {
  id: string;
  name: string;
  /** Emoji glyph shown in chips and lists. */
  icon: string;
  /** Hex color, used for progress bars and glass tints. */
  color: string;
  /** True for categories the user created themselves. */
  isCustom: boolean;
  /** Archived categories are hidden from pickers but keep their history. */
  archived: boolean;
  createdAt: string;
}

/**
 * How a month treats the previous month's result.
 * - `reset`: start fresh from the limit; nothing carries over.
 * - `carryover`: unspent money from last month is added to this month.
 * - `carryover-net`: as above, and last month's overspend is deducted too.
 */
export type RolloverMode = 'reset' | 'carryover' | 'carryover-net';

/**
 * A month's budget. Limits are denominated in `currency` (the budget currency).
 * Every month tracks its own spending; months without an explicit budget reuse
 * the most recent earlier month's limits and rollover mode as a template.
 */
export interface Budget {
  monthKey: MonthKey;
  currency: CurrencyCode;
  masterLimit: MinorUnits;
  /** Per-category limits keyed by category id. Missing = no category cap. */
  categoryLimits: Record<string, MinorUnits>;
  /** Optional for budgets persisted before rollover existed (treated as `reset`). */
  rollover?: RolloverMode;
}

export type TransactionType = 'expense' | 'income';

export interface Transaction {
  id: string;
  type: TransactionType;
  /** Positive amount in `currency` minor units. */
  amount: MinorUnits;
  currency: CurrencyCode;
  /** Required for expenses; income transactions link to an IncomeEvent instead. */
  categoryId: string | null;
  note: string;
  /** ISO-8601 timestamp of when the money moved. */
  occurredAt: string;
  monthKey: MonthKey;
  incomeEventId: string | null;
}

export type IncomeSource = 'freelance' | 'bonus' | 'refund' | 'gift' | 'side-hustle' | 'other';

/**
 * Unplanned, mid-month income. `allocation` is fixed at the moment of entry and
 * expressed in the budget currency so later FX moves don't rewrite history.
 */
export interface IncomeEvent {
  id: string;
  source: IncomeSource;
  label: string;
  amount: MinorUnits;
  currency: CurrencyCode;
  occurredAt: string;
  monthKey: MonthKey;
  allocation: IncomeAllocation;
}

export interface IncomeAllocation {
  /** Budget currency the two portions below are expressed in. */
  currency: CurrencyCode;
  /** Portion added to the month's spendable budget. */
  toBudget: MinorUnits;
  /** Portion diverted to a savings pool. */
  toSavings: MinorUnits;
  savingsPoolId: string | null;
  /** Exact amount credited to the pool, in the pool's currency (for reversal). */
  savingsCredited: MinorUnits;
}

export interface SavingsPool {
  id: string;
  name: string;
  icon: string;
  color: string;
  currency: CurrencyCode;
  balance: MinorUnits;
  target: MinorUnits | null;
}

export interface ExchangeRates {
  /** Code every rate is quoted against (1 base = rates[code] units of code). */
  base: CurrencyCode;
  rates: Record<CurrencyCode, number>;
  /** ISO timestamp of the provider's last update, or null if never fetched. */
  updatedAt: string | null;
}

export type ThemePreference = 'system' | 'light' | 'dark';

export interface Preferences {
  /** Currency the dashboard displays totals in. */
  displayCurrency: CurrencyCode;
  /** Default currency preselected when entering a transaction. */
  entryCurrency: CurrencyCode;
  theme: ThemePreference;
  /** Solid surfaces instead of blur, for legibility or low-power situations. */
  reduceTransparency: boolean;
  haptics: boolean;
  /** Dashboard headline: the whole month, or what's left to spend today. */
  heroView?: HeroView;
}

export type HeroView = 'month' | 'today';
