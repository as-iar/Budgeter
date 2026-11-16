import type { MonthKey } from '@/types/models';

export function monthKeyOf(date: Date): MonthKey {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${date.getFullYear()}-${m}`;
}

export function currentMonthKey(now: Date = new Date()): MonthKey {
  return monthKeyOf(now);
}

function parseMonthKey(key: MonthKey): { year: number; month: number } {
  const [y, m] = key.split('-');
  return { year: Number(y), month: Number(m) - 1 };
}

export function shiftMonth(key: MonthKey, delta: number): MonthKey {
  const { year, month } = parseMonthKey(key);
  return monthKeyOf(new Date(year, month + delta, 1));
}

export function daysInMonth(key: MonthKey): number {
  const { year, month } = parseMonthKey(key);
  return new Date(year, month + 1, 0).getDate();
}

export function monthLabel(key: MonthKey, locale?: string): string {
  const { year, month } = parseMonthKey(key);
  return new Date(year, month, 1).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
}

/**
 * Fraction of the month elapsed at `now`, in [0, 1]. Past months return 1 and
 * future months 0, so pacing math works for any month the user browses to.
 */
export function monthProgress(key: MonthKey, now: Date = new Date()): number {
  const current = currentMonthKey(now);
  if (key < current) return 1;
  if (key > current) return 0;
  const dayFraction = (now.getHours() * 60 + now.getMinutes()) / 1440;
  return Math.min(1, (now.getDate() - 1 + dayFraction) / daysInMonth(key));
}

/** Days remaining in the month including today (min 1 for the current month). */
export function daysLeft(key: MonthKey, now: Date = new Date()): number {
  const current = currentMonthKey(now);
  if (key < current) return 0;
  if (key > current) return daysInMonth(key);
  return Math.max(1, daysInMonth(key) - now.getDate() + 1);
}

export function formatDay(iso: string, locale?: string): string {
  return new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short' });
}

/** "3 Oct, 2:45 pm", day plus time of day, in the user's locale. */
export function formatDayTime(iso: string, locale?: string): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' });
  return `${formatDay(iso, locale)}, ${time}`;
}
