import { Text, TextInput, View } from 'react-native';

import { CurrencyStrip } from '@/components/forms/CurrencyStrip';
import { useTheme } from '@/theme/theme';
import type { CurrencyCode } from '@/types/models';
import { getCurrency } from '@/utils/currencies';

export interface AmountFieldProps {
  value: string;
  onChangeText: (text: string) => void;
  currency: CurrencyCode;
  onCurrencyChange?: (code: CurrencyCode) => void;
  label?: string;
  autoFocus?: boolean;
  /** Secondary line under the input, e.g. a converted preview. */
  hint?: string | null;
  error?: string | null;
}

export function AmountField({
  value,
  onChangeText,
  currency,
  onCurrencyChange,
  label = 'Amount',
  autoFocus,
  hint,
  error,
}: AmountFieldProps) {
  const theme = useTheme();
  const c = getCurrency(currency);

  return (
    <View className="gap-3">
      <Text style={{ color: theme.textMuted }} className="text-[13px] font-medium">
        {label}
      </Text>
      <View className="flex-row items-center gap-2">
        <Text style={{ color: theme.textMuted }} className="text-3xl font-semibold">
          {c.symbol}
        </Text>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          // Native autoFocus waits for the view to attach before raising the
          // keyboard; the sheet's entrance then rides the keyboard animation.
          autoFocus={autoFocus}
          keyboardType={c.decimals > 0 ? 'decimal-pad' : 'number-pad'}
          placeholder={c.decimals > 0 ? `0.${'0'.repeat(c.decimals)}` : '0'}
          placeholderTextColor={theme.textFaint}
          selectionColor={theme.accent}
          accessibilityLabel={`${label} in ${c.name}`}
          style={{ color: theme.text, flex: 1, fontSize: 40, fontWeight: '700', padding: 0 }}
        />
      </View>
      {error ? (
        <Text style={{ color: theme.danger }} className="text-sm">
          {error}
        </Text>
      ) : hint ? (
        <Text style={{ color: theme.textMuted }} className="text-sm">
          {hint}
        </Text>
      ) : null}
      {onCurrencyChange && <CurrencyStrip value={currency} onChange={onCurrencyChange} inset={20} />}
    </View>
  );
}
