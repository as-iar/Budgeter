import type { Budget, Category, ExchangeRates, IncomeEvent, Transaction } from '@/types/models';
import {
  computeMonthSummary,
  computeMonthSummaryWithRollover,
  resolveBudget,
  splitAllocation,
} from '@/utils/budgetMath';

const rates: ExchangeRates = { base: 'USD', rates: { USD: 1, EUR: 0.5 }, updatedAt: null };
const cat = (id: string): Category => ({
  id,
  name: id,
  icon: '•',
  color: '#fff',
  isCustom: false,
  archived: false,
  createdAt: '',
});
const expense = (amount: number, categoryId: string, currency = 'USD', monthKey = '2026-10'): Transaction => ({
  id: Math.random().toString(),
  type: 'expense',
  amount,
  currency,
  categoryId,
  note: '',
  occurredAt: `${monthKey}-05T10:00:00.000Z`,
  monthKey: monthKey as Transaction['monthKey'],
  incomeEventId: null,
});

describe('resolveBudget', () => {
  const budgets: Record<string, Budget> = {
    '2026-08': { monthKey: '2026-08', currency: 'USD', masterLimit: 100, categoryLimits: {} },
    '2026-09': { monthKey: '2026-09', currency: 'USD', masterLimit: 200, categoryLimits: { a: 50 } },
  };
  it('carries the latest earlier budget forward', () => {
    expect(resolveBudget(budgets, '2026-12', 'EUR')).toMatchObject({ monthKey: '2026-12', masterLimit: 200 });
  });
  it('falls back to an empty budget', () => {
    expect(resolveBudget(budgets, '2026-01', 'EUR')).toMatchObject({ masterLimit: 0, currency: 'EUR' });
  });
});

describe('splitAllocation', () => {
  it('always sums to the original amount', () => {
    for (const share of [0, 0.25, 0.333, 0.5, 0.75, 1]) {
      const { toBudget, toSavings } = splitAllocation(1001, share);
      expect(toBudget + toSavings).toBe(1001);
    }
  });
});

describe('computeMonthSummary', () => {
  const budget: Budget = { monthKey: '2026-10', currency: 'USD', masterLimit: 100_000, categoryLimits: { food: 20_000 } };
  const income: IncomeEvent = {
    id: 'i1',
    source: 'bonus',
    label: 'Bonus',
    amount: 30_000,
    currency: 'USD',
    occurredAt: '2026-10-10T00:00:00.000Z',
    monthKey: '2026-10',
    allocation: { currency: 'USD', toBudget: 20_000, toSavings: 10_000, savingsPoolId: 'p', savingsCredited: 10_000 },
  };

  const summary = computeMonthSummary({
    monthKey: '2026-10',
    budget,
    transactions: [
      expense(15_000, 'food'),
      expense(10_000, 'food', 'EUR'), // = 20,000 USD minor
      expense(5_000, 'fun', 'GBP'), // no rate → skipped
      expense(99_999, 'food', 'USD', '2026-09'), // other month → ignored
    ],
    incomeEvents: [income],
    categories: [cat('food'), cat('fun')],
    rates,
    now: new Date(2026, 9, 16, 0, 0),
  });

  it('totals spend across currencies in the budget currency', () => {
    expect(summary.spent).toBe(35_000);
    expect(summary.unconvertedCount).toBe(1);
  });
  it('adds only the budget portion of extra income to the limit', () => {
    expect(summary.extraToBudget).toBe(20_000);
    expect(summary.extraToSavings).toBe(10_000);
    expect(summary.effectiveLimit).toBe(120_000);
    expect(summary.remaining).toBe(85_000);
  });
  it('computes category utilisation and status', () => {
    const food = summary.categories.find((c) => c.category.id === 'food')!;
    expect(food.utilization).toBeCloseTo(1.75);
    expect(food.status).toBe('over');
  });
  it('computes pacing for the current month', () => {
    // Oct 16 00:00 → 15 of 31 days elapsed, 16 days left.
    expect(summary.daysLeft).toBe(16);
    expect(summary.expectedByNow).toBe(Math.round((120_000 * 15) / 31));
    // No expenses are dated today, so today's budget equals the even split.
    expect(summary.dailyAllowance).toBe(Math.floor(85_000 / 16));
    expect(summary.spentToday).toBe(0);
  });
  it("tracks today's spending against today's budget", () => {
    const now = new Date(2026, 9, 16, 15, 0);
    const today = { ...expense(2_000, 'food'), occurredAt: new Date(2026, 9, 16, 9, 0).toISOString() };
    const s = computeMonthSummary({
      monthKey: '2026-10',
      budget: { ...budget, categoryLimits: {} },
      transactions: [expense(15_000, 'food'), today],
      incomeEvents: [],
      categories: [cat('food')],
      rates,
      now,
    });
    // Remaining 83,000 after today's 2,000; 85,000 at start of day over 16 days.
    expect(s.spentToday).toBe(2_000);
    expect(s.dailyAllowance).toBe(Math.floor(85_000 / 16));
    expect(s.leftToday).toBe(Math.floor(85_000 / 16) - 2_000);
    expect(s.tomorrowAllowance).toBe(Math.floor(83_000 / 15));
  });
});

describe('rollover', () => {
  const base = { monthKey: '2026-08' as const, currency: 'USD', masterLimit: 1000, categoryLimits: {} };
  // Aug: spend 700 (300 left). Sep: spend 1500 (overspend). Oct: target.
  const transactions = [expense(700, 'food', 'USD', '2026-08'), expense(1500, 'food', 'USD', '2026-09')];
  const run = (rollover: Budget['rollover']) =>
    computeMonthSummaryWithRollover({
      monthKey: '2026-10',
      budgets: { '2026-08': { ...base, rollover } },
      fallbackCurrency: 'USD',
      transactions,
      incomeEvents: [],
      categories: [cat('food')],
      rates,
      now: new Date(2026, 9, 1),
    });

  it('reset: each month starts at the limit', () => {
    expect(run('reset')).toMatchObject({ carriedIn: 0, effectiveLimit: 1000 });
  });
  it('carryover: leftovers roll forward, overspend is not deducted', () => {
    // Sep gets +300 → 1300 limit, spends 1500 → -200; Oct carries max(0, -200) = 0.
    expect(run('carryover')).toMatchObject({ carriedIn: 0, effectiveLimit: 1000 });
  });
  it('carryover-net: overspend is deducted from the next month', () => {
    expect(run('carryover-net')).toMatchObject({ carriedIn: -200, effectiveLimit: 800 });
  });
  it('carries leftovers across consecutive months', () => {
    const r = computeMonthSummaryWithRollover({
      monthKey: '2026-10',
      budgets: { '2026-08': { ...base, rollover: 'carryover' } },
      fallbackCurrency: 'USD',
      transactions: [expense(700, 'food', 'USD', '2026-08'), expense(100, 'food', 'USD', '2026-09')],
      incomeEvents: [],
      categories: [cat('food')],
      rates,
    });
    // Aug leaves 300; Sep has 1300, spends 100 → 1200 carried into Oct.
    expect(r).toMatchObject({ carriedIn: 1200, effectiveLimit: 2200 });
  });
  it('converts carry-over when the budget currency changes', () => {
    const r = computeMonthSummaryWithRollover({
      monthKey: '2026-09',
      budgets: {
        '2026-08': { ...base, rollover: 'carryover' },
        '2026-09': { monthKey: '2026-09', currency: 'EUR', masterLimit: 500, categoryLimits: {}, rollover: 'carryover' },
      },
      fallbackCurrency: 'USD',
      transactions: [expense(700, 'food', 'USD', '2026-08')],
      incomeEvents: [],
      categories: [cat('food')],
      rates,
    });
    expect(r).toMatchObject({ currency: 'EUR', carriedIn: 150, effectiveLimit: 650 });
  });
  it('does not carry from months that had no budget', () => {
    const r = computeMonthSummaryWithRollover({
      monthKey: '2026-10',
      budgets: { '2026-10': { ...base, monthKey: '2026-10', rollover: 'carryover-net' } },
      fallbackCurrency: 'USD',
      transactions: [expense(5000, 'food', 'USD', '2026-09')],
      incomeEvents: [],
      categories: [cat('food')],
      rates,
    });
    expect(r.carriedIn).toBe(0);
  });
});
