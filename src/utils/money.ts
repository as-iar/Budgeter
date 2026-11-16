import { getLocales } from 'expo-localization';

import type { CurrencyCode, ExchangeRates, MinorUnits } from '@/types/models';
import { getCurrency } from '@/utils/currencies';

const LOCALE = getLocales()[0]?.languageTag ?? 'en-US';

function scale(code: CurrencyCode): number {
  return 10 ** getCurrency(code).decimals;
}

/** Major units (e.g. 12.34) → minor units (1234), rounded half away from zero. */
export function toMinor(major: number, code: CurrencyCode): MinorUnits {
  const raw = major * scale(code);
  // Nudge by epsilon so 1.005 * 100 = 100.49999… still rounds to 101.
  return Math.sign(raw) * Math.round(Math.abs(raw) + 1e-9);
}

export function fromMinor(minor: MinorUnits, code: CurrencyCode): number {
  return minor / scale(code);
}

/**
 * Parses free-form user input ("1,234.50", "1 234,5", "12.") into minor units.
 * The last `.` or `,` is treated as the decimal separator when it is followed
 * by no more digits than the currency allows; every other separator is grouping.
 * Returns null for empty, negative, or malformed input.
 */
export function parseAmountInput(input: string, code: CurrencyCode): MinorUnits | null {
  const cleaned = input.replace(/[\s  ']/g, '');
  if (!cleaned || !/^[\d.,]+$/.test(cleaned)) return null;

  const { decimals } = getCurrency(code);
  const lastSep = Math.max(cleaned.lastIndexOf('.'), cleaned.lastIndexOf(','));
  let intPart = cleaned;
  let fracPart = '';
  if (lastSep !== -1) {
    const tail = cleaned.slice(lastSep + 1);
    const head = cleaned.slice(0, lastSep);
    const mixedSeparators = head.includes(cleaned[lastSep] === '.' ? ',' : '.');
    const headIsZero = /^0*$/.test(head.replace(/[.,]/g, ''));
    // Exactly three trailing digits reads as thousands grouping ("1,000") unless
    // the currency has three minor digits (KWD "1.500"), both separator kinds
    // appear ("1.234,567"), or the integer part is zero ("0.999").
    const looksDecimal = tail.length !== 3 || decimals >= 3 || mixedSeparators || headIsZero;
    if (looksDecimal) {
      intPart = cleaned.slice(0, lastSep);
      fracPart = tail;
    }
  }
  const intDigits = intPart.replace(/[.,]/g, '');
  if (!intDigits && !fracPart) return null;

  const major = Number(`${intDigits || '0'}.${fracPart || '0'}`);
  if (!Number.isFinite(major)) return null;
  // Extra precision beyond the currency's minor unit is rounded, not truncated.
  return toMinor(major, code);
}

/** Minor units → plain editable string ("1234.5" style, no grouping). */
export function minorToInput(minor: MinorUnits, code: CurrencyCode): string {
  const { decimals } = getCurrency(code);
  if (minor === 0) return '';
  return fromMinor(minor, code).toFixed(decimals).replace(/\.?0+$/, '');
}

const formatterCache = new Map<string, Intl.NumberFormat>();

function getFormatter(code: CurrencyCode, compact: boolean): Intl.NumberFormat {
  const key = `${code}|${compact}`;
  let fmt = formatterCache.get(key);
  if (!fmt) {
    const { decimals } = getCurrency(code);
    try {
      fmt = new Intl.NumberFormat(LOCALE, {
        style: 'currency',
        currency: code,
        currencyDisplay: 'narrowSymbol',
        ...(compact
          ? { notation: 'compact', maximumFractionDigits: 1 }
          : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }),
      });
    } catch {
      // Older ICU builds may reject narrowSymbol/compact; fall back gracefully.
      fmt = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: code });
    }
    formatterCache.set(key, fmt);
  }
  return fmt;
}

export interface FormatOptions {
  compact?: boolean;
  /** Prefix positive values with "+". */
  showPlus?: boolean;
}

export function formatMoney(minor: MinorUnits, code: CurrencyCode, opts: FormatOptions = {}): string {
  const text = getFormatter(code, !!opts.compact).format(fromMinor(minor, code));
  return opts.showPlus && minor > 0 ? `+${text}` : text;
}

/**
 * Converts between currencies using rates quoted against `rates.base`.
 * Returns null when either side has no known rate, so callers can surface that
 * rather than silently showing a wrong number.
 */
export function convertMinor(
  minor: MinorUnits,
  from: CurrencyCode,
  to: CurrencyCode,
  rates: ExchangeRates,
): MinorUnits | null {
  if (from === to) return minor;
  const fromRate = from === rates.base ? 1 : rates.rates[from];
  const toRate = to === rates.base ? 1 : rates.rates[to];
  if (!fromRate || !toRate) return null;
  const major = fromMinor(minor, from);
  return toMinor((major / fromRate) * toRate, to);
}

/** Rate for 1 unit of `from` expressed in `to`, or null if unknown. */
export function crossRate(from: CurrencyCode, to: CurrencyCode, rates: ExchangeRates): number | null {
  if (from === to) return 1;
  const fromRate = from === rates.base ? 1 : rates.rates[from];
  const toRate = to === rates.base ? 1 : rates.rates[to];
  if (!fromRate || !toRate) return null;
  return toRate / fromRate;
}
