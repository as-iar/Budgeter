import { useState } from 'react';
import { Text, View } from 'react-native';

import { AmountField } from '@/components/forms/AmountField';
import { Chip } from '@/components/forms/Chip';
import { FieldLabel, GlassTextInput } from '@/components/forms/Field';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassSheet } from '@/components/glass/GlassSheet';
import { useBudgetStore } from '@/store/useBudgetStore';
import { useTheme } from '@/theme/theme';
import type { CurrencyCode, IncomeSource } from '@/types/models';
import { splitAllocation } from '@/utils/budgetMath';
import { currentMonthKey } from '@/utils/dates';
import { haptic } from '@/utils/haptics';
import { convertMinor, formatMoney, parseAmountInput } from '@/utils/money';

export const INCOME_SOURCES: { key: IncomeSource; label: string; icon: string }[] = [
  { key: 'freelance', label: 'Freelance', icon: '💻' },
  { key: 'bonus', label: 'Bonus', icon: '🎉' },
  { key: 'refund', label: 'Refund', icon: '↩️' },
  { key: 'gift', label: 'Gift', icon: '🎁' },
  { key: 'side-hustle', label: 'Side hustle', icon: '🚀' },
  { key: 'other', label: 'Other', icon: '💰' },
];

const SPLITS = [
  { share: 1, label: 'All to budget' },
  { share: 0.75, label: '75 / 25' },
  { share: 0.5, label: '50 / 50' },
  { share: 0.25, label: '25 / 75' },
  { share: 0, label: 'All to savings' },
] as const;

export interface ExtraIncomeSheetProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Logs unplanned mid-month income and decides where it goes: boost this
 * month's spendable budget, divert to a savings pool, or split between them.
 */
export function ExtraIncomeSheet(props: ExtraIncomeSheetProps) {
  // Mounting fresh on open gives every visit a clean form.
  return props.visible ? <ExtraIncomeSheetContent {...props} /> : null;
}

function ExtraIncomeSheetContent({ onClose }: ExtraIncomeSheetProps) {
  const theme = useTheme();
  const monthKey = currentMonthKey();
  const entryCurrency = useBudgetStore((s) => s.preferences.entryCurrency);
  const rates = useBudgetStore((s) => s.rates);
  const pools = useBudgetStore((s) => s.savingsPools);
  const addIncome = useBudgetStore((s) => s.addIncome);
  const budgetCurrency = useBudgetStore((s) => s.getBudget(monthKey).currency);

  const [amountText, setAmountText] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(entryCurrency);
  const [source, setSource] = useState<IncomeSource>('freelance');
  const [label, setLabel] = useState('');
  const [share, setShare] = useState<number>(1);
  const [poolId, setPoolId] = useState<string | null>(pools[0]?.id ?? null);
  const [error, setError] = useState<string | null>(null);

  const amount = parseAmountInput(amountText, currency);
  const inBudget = amount !== null ? convertMinor(amount, currency, budgetCurrency, rates) : null;
  const split = inBudget !== null ? splitAllocation(inBudget, share) : null;

  const save = () => {
    if (amount === null) return setError('Enter an amount.');
    const res = addIncome({ source, label, amount, currency, budgetShare: share, savingsPoolId: poolId });
    if (!res.ok) {
      haptic.warning();
      return setError(res.error);
    }
    haptic.success();
    onClose();
  };

  return (
    <GlassSheet
      visible
      expectsKeyboard
      onClose={onClose}
      title="Extra income"
      footer={<GlassButton label="Add income" icon="add" variant="primary" size="lg" onPress={save} />}
    >
      <AmountField
        value={amountText}
        onChangeText={(t) => {
          setAmountText(t);
          setError(null);
        }}
        currency={currency}
        onCurrencyChange={setCurrency}
        autoFocus
        error={amount !== null && inBudget === null ? `No ${currency}→${budgetCurrency} rate yet.` : null}
      />

      <View className="gap-2">
        <FieldLabel>Source</FieldLabel>
        <View className="flex-row flex-wrap gap-2">
          {INCOME_SOURCES.map((s) => (
            <Chip key={s.key} label={s.label} leading={s.icon} selected={s.key === source} onPress={() => setSource(s.key)} />
          ))}
        </View>
      </View>

      <GlassTextInput label="Description" value={label} onChangeText={setLabel} placeholder="e.g. Logo project for Acme" maxLength={60} />

      <View className="gap-2">
        <FieldLabel>Allocate (budget / savings)</FieldLabel>
        <View className="flex-row flex-wrap gap-2">
          {SPLITS.map((s) => (
            <Chip key={s.label} label={s.label} selected={s.share === share} onPress={() => setShare(s.share)} />
          ))}
        </View>
      </View>

      {share < 1 && (
        <View className="gap-2">
          <FieldLabel>Savings pool</FieldLabel>
          <View className="flex-row flex-wrap gap-2">
            {pools.map((p) => (
              <Chip
                key={p.id}
                label={p.name}
                leading={p.icon}
                color={p.color}
                selected={p.id === poolId}
                onPress={() => setPoolId(p.id)}
              />
            ))}
          </View>
        </View>
      )}

      {split && (
        <GlassCard radius={20} padding={16}>
          <View className="flex-row justify-between">
            <View className="gap-1">
              <Text style={{ color: theme.textMuted }} className="text-[13px]">
                Budget boost
              </Text>
              <Text style={{ color: theme.positive }} className="text-lg font-bold">
                {formatMoney(split.toBudget, budgetCurrency, { showPlus: true })}
              </Text>
            </View>
            <View className="items-end gap-1">
              <Text style={{ color: theme.textMuted }} className="text-[13px]">
                To savings
              </Text>
              <Text style={{ color: theme.accent }} className="text-lg font-bold">
                {formatMoney(split.toSavings, budgetCurrency, { showPlus: true })}
              </Text>
            </View>
          </View>
        </GlassCard>
      )}

      {error && (
        <Text style={{ color: theme.danger }} className="text-sm font-medium">
          {error}
        </Text>
      )}
    </GlassSheet>
  );
}
