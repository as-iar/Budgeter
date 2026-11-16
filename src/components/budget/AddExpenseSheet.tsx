import { useCallback, useState } from 'react';
import { Text } from 'react-native';

import { AmountField } from '@/components/forms/AmountField';
import { CategoryPicker } from '@/components/forms/CategoryPicker';
import { GlassTextInput } from '@/components/forms/Field';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassSheet } from '@/components/glass/GlassSheet';
import { useBudgetStore } from '@/store/useBudgetStore';
import { useTheme } from '@/theme/theme';
import type { CurrencyCode } from '@/types/models';
import { currentMonthKey } from '@/utils/dates';
import { haptic } from '@/utils/haptics';
import { convertMinor, formatMoney, minorToInput, parseAmountInput } from '@/utils/money';

export interface AddExpenseSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Starting values, e.g. from a detected payment notification. */
  prefill?: { amount: number; currency: CurrencyCode; note: string; occurredAt: string };
  onSaved?: () => void;
}

export function AddExpenseSheet(props: AddExpenseSheetProps) {
  // Mounting fresh on open gives every visit a clean form.
  return props.visible ? <AddExpenseSheetContent {...props} /> : null;
}

function AddExpenseSheetContent({ onClose, prefill, onSaved }: AddExpenseSheetProps) {
  const theme = useTheme();
  const entryCurrency = useBudgetStore((s) => s.preferences.entryCurrency);
  const rates = useBudgetStore((s) => s.rates);
  const addExpense = useBudgetStore((s) => s.addExpense);
  const monthKey = currentMonthKey();
  const budgetCurrency = useBudgetStore((s) => s.getBudget(monthKey).currency);

  const [amountText, setAmountText] = useState(prefill ? minorToInput(prefill.amount, prefill.currency) : '');
  const [currency, setCurrency] = useState<CurrencyCode>(prefill?.currency ?? entryCurrency);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [note, setNote] = useState(prefill?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const selectCategory = useCallback((id: string) => {
    setCategoryId(id);
    setError(null);
  }, []);

  const amount = parseAmountInput(amountText, currency);
  const converted = amount !== null && currency !== budgetCurrency ? convertMinor(amount, currency, budgetCurrency, rates) : null;
  const hint =
    amount !== null && currency !== budgetCurrency
      ? converted !== null
        ? `≈ ${formatMoney(converted, budgetCurrency)} in your budget currency`
        : `No ${currency}→${budgetCurrency} rate yet, refresh rates in Settings`
      : null;

  const save = () => {
    if (amount === null) return setError('Enter an amount.');
    if (!categoryId) return setError('Pick a category.');
    const res = addExpense({ amount, currency, categoryId, note, occurredAt: prefill?.occurredAt });
    if (!res.ok) {
      haptic.warning();
      return setError(res.error);
    }
    haptic.success();
    onSaved?.();
    onClose();
  };

  return (
    <GlassSheet
      visible
      expectsKeyboard
      onClose={onClose}
      title="Add expense"
      footer={<GlassButton label="Save expense" icon="checkmark" variant="primary" size="lg" onPress={save} />}
    >
      <AmountField
        value={amountText}
        onChangeText={(t) => {
          setAmountText(t);
          setError(null);
        }}
        currency={currency}
        onCurrencyChange={setCurrency}
        autoFocus={!prefill}
        hint={hint}
      />
      <CategoryPicker value={categoryId} onChange={selectCategory} monthKey={monthKey} />
      <GlassTextInput label="Note" value={note} onChangeText={setNote} placeholder="Optional" maxLength={80} />
      {error && (
        <Text style={{ color: theme.danger }} className="text-sm font-medium">
          {error}
        </Text>
      )}
    </GlassSheet>
  );
}
