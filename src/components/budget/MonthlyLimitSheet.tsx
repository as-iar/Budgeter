import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AmountField } from '@/components/forms/AmountField';
import { FieldLabel } from '@/components/forms/Field';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassSheet } from '@/components/glass/GlassSheet';
import { useBudgetStore } from '@/store/useBudgetStore';
import { useTheme } from '@/theme/theme';
import type { CurrencyCode, MonthKey, RolloverMode } from '@/types/models';
import { monthLabel, shiftMonth } from '@/utils/dates';
import { haptic } from '@/utils/haptics';
import { minorToInput, parseAmountInput } from '@/utils/money';

export const ROLLOVER_OPTIONS: { mode: RolloverMode; title: string; body: string; icon: string }[] = [
  { mode: 'reset', icon: '🔄', title: 'Fresh start', body: 'Every month starts at the limit. Leftovers and overspending are forgotten.' },
  { mode: 'carryover', icon: '➕', title: 'Carry over leftovers', body: 'Money you didn’t spend last month is added to this month.' },
  {
    mode: 'carryover-net',
    icon: '⚖️',
    title: 'Carry over leftovers and overspending',
    body: 'Leftovers are added. If you went over last month, the extra is taken off this month.',
  },
];

export interface MonthlyLimitSheetProps {
  visible: boolean;
  onClose: () => void;
  monthKey: MonthKey;
}

/**
 * Sets a month's limit, budget currency and rollover mode. Each month tracks
 * its own spending; these settings are reused by later months until changed.
 */
export function MonthlyLimitSheet(props: MonthlyLimitSheetProps) {
  // Mounting fresh on open gives every visit a clean form.
  return props.visible ? <MonthlyLimitSheetContent {...props} /> : null;
}

function MonthlyLimitSheetContent({ onClose, monthKey }: MonthlyLimitSheetProps) {
  const theme = useTheme();
  const getBudget = useBudgetStore((s) => s.getBudget);
  const [initial] = useState(() => getBudget(monthKey));
  const setMasterLimit = useBudgetStore((s) => s.setMasterLimit);
  const setBudgetCurrency = useBudgetStore((s) => s.setBudgetCurrency);
  const setRollover = useBudgetStore((s) => s.setRollover);
  const [rollover, setRolloverChoice] = useState<RolloverMode>(initial.rollover ?? 'reset');

  const [text, setText] = useState(() => minorToInput(initial.masterLimit, initial.currency));
  const [currency, setCurrency] = useState<CurrencyCode>(initial.currency);
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    const amount = parseAmountInput(text || '0', currency);
    if (amount === null) return setError('Enter a valid amount.');
    const res = setBudgetCurrency(monthKey, currency, true);
    if (!res.ok) return setError(res.error);
    setMasterLimit(monthKey, amount);
    setRollover(monthKey, rollover);
    haptic.success();
    onClose();
  };

  return (
    <GlassSheet
      visible
      expectsKeyboard
      onClose={onClose}
      title="Monthly limit"
      footer={<GlassButton label="Save limit" icon="checkmark" variant="primary" size="lg" onPress={save} />}
    >
      <AmountField
        label={`Spending limit · ${monthLabel(monthKey)}`}
        value={text}
        onChangeText={(t) => {
          setText(t);
          setError(null);
        }}
        currency={currency}
        onCurrencyChange={setCurrency}
        autoFocus
        error={error}
        hint="Changing the budget currency converts existing category limits at today's rate."
      />
      <View className="gap-2">
        <FieldLabel>{`Coming from ${monthLabel(shiftMonth(monthKey, -1))}`}</FieldLabel>
        {ROLLOVER_OPTIONS.map((o) => {
          const selected = o.mode === rollover;
          return (
            <Pressable
              key={o.mode}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => {
                haptic.tap();
                setRolloverChoice(o.mode);
              }}
              style={{
                borderColor: selected ? theme.accent : theme.glass.border,
                backgroundColor: selected ? `${theme.accent}22` : theme.glass.fill,
              }}
              className="flex-row items-center gap-3 rounded-2xl border px-4 py-3"
            >
              <Text style={{ fontSize: 20 }}>{o.icon}</Text>
              <View className="flex-1">
                <Text style={{ color: theme.text }} className="text-[15px] font-semibold">
                  {o.title}
                </Text>
                <Text style={{ color: theme.textMuted }} className="text-xs">
                  {o.body}
                </Text>
              </View>
              <View
                style={{ borderColor: selected ? theme.accent : theme.textFaint }}
                className="h-5 w-5 items-center justify-center rounded-full border-2"
              >
                {selected && <View style={{ backgroundColor: theme.accent }} className="h-2.5 w-2.5 rounded-full" />}
              </View>
            </Pressable>
          );
        })}
      </View>
      <Text style={{ color: theme.textMuted }} className="text-sm">
        Each month tracks its own spending. Your limit and this choice apply to later months as well, until you change them.
      </Text>
    </GlassSheet>
  );
}
