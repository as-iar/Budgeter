import type { CurrencyCode, ExchangeRates } from '@/types/models';

/**
 * Exchange-rate provider abstraction. The app only depends on this interface, so
 * swapping in a paid/self-hosted feed means writing one more provider.
 */
export interface RateProvider {
  readonly name: string;
  fetchLatest(base: CurrencyCode, signal?: AbortSignal): Promise<ExchangeRates>;
}

interface OpenErApiResponse {
  result: 'success' | 'error';
  base_code: string;
  time_last_update_unix: number;
  rates: Record<string, number>;
  'error-type'?: string;
}

/** Free, key-less daily rates from ExchangeRate-API's open endpoint. */
export const openErApiProvider: RateProvider = {
  name: 'ExchangeRate-API (open)',
  async fetchLatest(base, signal) {
    const res = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(base)}`, { signal });
    if (!res.ok) throw new Error(`Rate request failed (${res.status})`);
    const body = (await res.json()) as OpenErApiResponse;
    if (body.result !== 'success') throw new Error(`Rate provider error: ${body['error-type'] ?? 'unknown'}`);
    return {
      base: body.base_code,
      rates: body.rates,
      updatedAt: new Date(body.time_last_update_unix * 1000).toISOString(),
    };
  },
};

/** Rates older than this are refreshed automatically on app start. */
export const RATES_MAX_AGE_MS = 12 * 60 * 60 * 1000;

export function ratesAreStale(rates: ExchangeRates, now = Date.now()): boolean {
  if (!rates.updatedAt) return true;
  return now - new Date(rates.updatedAt).getTime() > RATES_MAX_AGE_MS;
}

export async function fetchRatesWithTimeout(
  base: CurrencyCode,
  provider: RateProvider = openErApiProvider,
  timeoutMs = 10_000,
): Promise<ExchangeRates> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await provider.fetchLatest(base, controller.signal);
  } finally {
    clearTimeout(timer);
  }
}
