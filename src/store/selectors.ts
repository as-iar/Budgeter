import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { useBudgetStore } from '@/store/useBudgetStore';
import type { MonthKey } from '@/types/models';
import { computeMonthSummaryWithRollover, resolveBudget, type MonthSummary } from '@/utils/budgetMath';
import { convertMinor, formatMoney, type FormatOptions } from '@/utils/money';

/** Memoised month summary (with rollover); recomputes only when its inputs change. */
export function useMonthSummary(monthKey: MonthKey): MonthSummary {
  const { budgets, transactions, incomeEvents, categories, rates, fallback } = useBudgetStore(
    useShallow((s) => ({
      budgets: s.budgets,
      transactions: s.transactions,
      incomeEvents: s.incomeEvents,
      categories: s.categories,
      rates: s.rates,
      fallback: s.preferences.displayCurrency,
    })),
  );
  return useMemo(
    () =>
      computeMonthSummaryWithRollover({
        monthKey,
        budgets,
        fallbackCurrency: fallback,
        transactions,
        incomeEvents,
        categories,
        rates,
      }),
    [monthKey, budgets, transactions, incomeEvents, categories, rates, fallback],
  );
}

/** Converts a budget-currency amount into the user's display currency. */
export function useDisplayConverter(fromCurrency: string) {
  const { rates, display } = useBudgetStore(
    useShallow((s) => ({ rates: s.rates, display: s.preferences.displayCurrency })),
  );
  return useMemo(() => {
    const convert = (minor: number) => convertMinor(minor, fromCurrency, display, rates);
    /** Formats in the display currency, falling back to the source currency if no rate exists. */
    const format = (minor: number, opts?: FormatOptions) => {
      const converted = convert(minor);
      return converted === null ? formatMoney(minor, fromCurrency, opts) : formatMoney(converted, display, opts);
    };
    const available = convert(0) !== null;
    return { display, isConverted: fromCurrency !== display && available, available, convert, format };
  }, [fromCurrency, display, rates]);
}

/** The budget in force for a month (explicit or carried forward), memoised. */
export function useBudget(monthKey: MonthKey) {
  const budgets = useBudgetStore((s) => s.budgets);
  const fallback = useBudgetStore((s) => s.preferences.displayCurrency);
  return useMemo(() => resolveBudget(budgets, monthKey, fallback), [budgets, monthKey, fallback]);
}
