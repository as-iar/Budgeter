import { useMemo } from 'react';
import { ScrollView } from 'react-native';

import { Chip } from '@/components/forms/Chip';
import { useBudgetStore } from '@/store/useBudgetStore';
import type { CurrencyCode } from '@/types/models';
import { CURRENCIES } from '@/utils/currencies';

export interface CurrencyStripProps {
  value: CurrencyCode;
  onChange: (code: CurrencyCode) => void;
  /** Horizontal inset so chips align with surrounding content. */
  inset?: number;
}

/**
 * Horizontally scrolling currency selector. Currencies the user actually uses
 * (preferences + transaction history) are pinned to the front.
 */
export function CurrencyStrip({ value, onChange, inset = 0 }: CurrencyStripProps) {
  const prefs = useBudgetStore((s) => s.preferences);
  const transactions = useBudgetStore((s) => s.transactions);

  const ordered = useMemo(() => {
    const pinned = new Set<CurrencyCode>([prefs.displayCurrency, prefs.entryCurrency]);
    for (const t of transactions.slice(0, 200)) pinned.add(t.currency);
    const head = CURRENCIES.filter((c) => pinned.has(c.code));
    const tail = CURRENCIES.filter((c) => !pinned.has(c.code));
    return [...head, ...tail];
    // Ordering is computed when history changes, not on every selection, so chips don't jump.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transactions, prefs.displayCurrency]);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8, paddingHorizontal: inset }}
      style={{ marginHorizontal: -inset, flexGrow: 0 }}
      keyboardShouldPersistTaps="handled"
    >
      {ordered.map((c) => (
        <Chip
          key={c.code}
          label={c.code}
          leading={c.flag}
          selected={c.code === value}
          onPress={() => onChange(c.code)}
          accessibilityLabel={`${c.name} (${c.code})`}
        />
      ))}
    </ScrollView>
  );
}
