import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { GlassButton } from '@/components/glass/GlassButton';
import { FieldLabel, GlassTextInput } from '@/components/forms/Field';
import { CATEGORY_COLORS, CATEGORY_ICONS } from '@/store/defaults';
import type { Result } from '@/store/useBudgetStore';
import { useTheme } from '@/theme/theme';
import type { CurrencyCode, MinorUnits } from '@/types/models';
import { getCurrency } from '@/utils/currencies';
import { haptic } from '@/utils/haptics';
import { minorToInput, parseAmountInput } from '@/utils/money';

export interface CategoryFormValues {
  name: string;
  icon: string;
  color: string;
  /** Monthly cap in the budget currency; null = uncapped. */
  limit: MinorUnits | null;
}

export interface CategoryFormProps {
  initial?: Partial<CategoryFormValues>;
  budgetCurrency: CurrencyCode;
  submitLabel: string;
  onSubmit: (values: CategoryFormValues) => Result<unknown>;
  onCancel?: () => void;
}

/** Create / edit a category: name, emoji, colour and optional monthly cap. */
export function CategoryForm({ initial, budgetCurrency, submitLabel, onSubmit, onCancel }: CategoryFormProps) {
  const theme = useTheme();
  const [name, setName] = useState(initial?.name ?? '');
  const [icon, setIcon] = useState(initial?.icon ?? CATEGORY_ICONS[0]);
  const [color, setColor] = useState(initial?.color ?? CATEGORY_COLORS[0]);
  const [limitText, setLimitText] = useState(
    initial?.limit != null ? minorToInput(initial.limit, budgetCurrency) : '',
  );
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    let limit: MinorUnits | null = null;
    if (limitText.trim()) {
      limit = parseAmountInput(limitText, budgetCurrency);
      if (limit === null) return setError('That limit is not a valid amount.');
    }
    const res = onSubmit({ name, icon, color, limit });
    if (!res.ok) {
      haptic.warning();
      setError(res.error);
    } else {
      haptic.success();
    }
  };

  return (
    <View className="gap-4">
      <View className="flex-row items-end gap-3">
        <View
          style={{ backgroundColor: `${color}33`, borderColor: color }}
          className="h-[52px] w-[52px] items-center justify-center rounded-2xl border"
        >
          <Text style={{ fontSize: 26 }}>{icon}</Text>
        </View>
        <View className="flex-1">
          <GlassTextInput
            label="Category name"
            value={name}
            onChangeText={(t) => {
              setName(t);
              setError(null);
            }}
            placeholder="e.g. Pets, Coffee, Gym"
            maxLength={32}
            autoCapitalize="words"
            returnKeyType="done"
          />
        </View>
      </View>

      <View className="gap-2">
        <FieldLabel>Icon</FieldLabel>
        <View className="flex-row flex-wrap gap-2">
          {CATEGORY_ICONS.map((emoji) => (
            <Pressable
              key={emoji}
              accessibilityLabel={`Icon ${emoji}`}
              accessibilityState={{ selected: emoji === icon }}
              onPress={() => setIcon(emoji)}
              style={{
                borderColor: emoji === icon ? color : 'transparent',
                backgroundColor: emoji === icon ? `${color}26` : theme.glass.fill,
              }}
              className="h-11 w-11 items-center justify-center rounded-xl border-2"
            >
              <Text style={{ fontSize: 20 }}>{emoji}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View className="gap-2">
        <FieldLabel>Colour</FieldLabel>
        <View className="flex-row flex-wrap gap-3">
          {CATEGORY_COLORS.map((c) => (
            <Pressable
              key={c}
              accessibilityLabel={`Colour ${c}`}
              accessibilityState={{ selected: c === color }}
              onPress={() => setColor(c)}
              style={{ backgroundColor: c, borderColor: c === color ? theme.text : 'transparent' }}
              className="h-9 w-9 rounded-full border-[3px]"
            />
          ))}
        </View>
      </View>

      <GlassTextInput
        label={`Monthly limit (${getCurrency(budgetCurrency).code}, optional)`}
        value={limitText}
        onChangeText={(t) => {
          setLimitText(t);
          setError(null);
        }}
        keyboardType="decimal-pad"
        placeholder="No limit"
      />

      {error && (
        <Text style={{ color: theme.danger }} className="text-sm">
          {error}
        </Text>
      )}

      <View className="flex-row gap-3">
        {onCancel && <GlassButton label="Cancel" onPress={onCancel} style={{ flex: 1 }} />}
        <GlassButton label={submitLabel} variant="primary" onPress={submit} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
