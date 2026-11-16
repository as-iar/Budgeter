import { getLocales } from 'expo-localization';

import type { Category, CurrencyCode, SavingsPool } from '@/types/models';
import { DEFAULT_CURRENCY, isSupportedCurrency } from '@/utils/currencies';

export function detectDeviceCurrency(): CurrencyCode {
  const code = getLocales()[0]?.currencyCode;
  return isSupportedCurrency(code) ? code : DEFAULT_CURRENCY;
}

const SEED_DATE = '2026-01-01T00:00:00.000Z';

const builtIn = (id: string, name: string, icon: string, color: string): Category => ({
  id,
  name,
  icon,
  color,
  isCustom: false,
  archived: false,
  createdAt: SEED_DATE,
});

export const DEFAULT_CATEGORIES: Category[] = [
  builtIn('cat_housing', 'Housing', '🏠', '#7FA7D9'),
  builtIn('cat_food', 'Food & Groceries', '🛒', '#7CC4A0'),
  builtIn('cat_dining', 'Dining Out', '🍜', '#C9A46A'),
  builtIn('cat_transport', 'Transport', '🚗', '#73B1D4'),
  builtIn('cat_utilities', 'Utilities', '💡', '#D9C27A'),
  builtIn('cat_entertainment', 'Entertainment', '🎬', '#D48FB0'),
  builtIn('cat_subscriptions', 'Subscriptions', '📺', '#9B8FD1'),
  builtIn('cat_health', 'Health', '🩺', '#E08A7E'),
  builtIn('cat_shopping', 'Shopping', '🛍️', '#E3A66B'),
];

export function defaultSavingsPool(currency: CurrencyCode): SavingsPool {
  return {
    id: 'pool_default',
    name: 'Savings',
    icon: '🏦',
    color: '#7CC4A0',
    currency,
    balance: 0,
    target: null,
  };
}

/**
 * Choices offered when creating a custom category or savings pool. Muted,
 * equal-lightness tones so no category shouts louder than another.
 */
export const CATEGORY_COLORS = [
  '#7FA7D9', '#9B8FD1', '#D48FB0', '#E08A7E', '#E3A66B', '#C9A46A',
  '#D9C27A', '#AFC47A', '#7CC4A0', '#6CBDB2', '#73B1D4', '#A3AAB5',
] as const;

/** v1 palette, index-aligned with CATEGORY_COLORS, for migrating stored colours. */
export const LEGACY_CATEGORY_COLORS = [
  '#7C8CFF', '#A78BFA', '#F472B6', '#F87171', '#FB923C', '#F59E0B',
  '#FACC15', '#A3E635', '#34D399', '#2DD4BF', '#38BDF8', '#94A3B8',
] as const;

export const CATEGORY_ICONS = [
  '🏠', '🛒', '🍜', '☕', '🍺', '🚗', '⛽', '🚆', '✈️', '💡', '📱', '🌐',
  '🎬', '🎮', '🎵', '📺', '📚', '🎓', '🩺', '💊', '🏋️', '💇', '👕', '🛍️',
  '🎁', '🐶', '👶', '🧾', '💳', '🏦', '🛠️', '🌱', '🧳', '⚽', '💼', '❤️',
] as const;
