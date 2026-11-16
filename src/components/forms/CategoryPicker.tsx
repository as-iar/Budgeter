import { memo, useState } from 'react';
import { View } from 'react-native';

import { Chip } from '@/components/forms/Chip';
import { CategoryForm } from '@/components/forms/CategoryForm';
import { FieldLabel } from '@/components/forms/Field';
import { GlassCard } from '@/components/glass/GlassCard';
import { useBudgetStore } from '@/store/useBudgetStore';
import type { Category, MonthKey } from '@/types/models';

export interface CategoryPickerProps {
  value: string | null;
  onChange: (categoryId: string) => void;
  monthKey: MonthKey;
}

/**
 * Category chips plus an inline "New category" form. Categories created here
 * are persisted immediately and appear in every future picker.
 *
 * Memoized (pass a stable `onChange`) so typing elsewhere in the sheet doesn't
 * re-render the chips, and switching category re-renders only the two chips
 * whose selection changed.
 */
export const CategoryPicker = memo(function CategoryPicker({ value, onChange, monthKey }: CategoryPickerProps) {
  const categories = useBudgetStore((s) => s.categories);
  const addCategory = useBudgetStore((s) => s.addCategory);
  const budgetCurrency = useBudgetStore((s) => s.getBudget(monthKey).currency);
  const [creating, setCreating] = useState(false);
  const active = categories.filter((c) => !c.archived);

  return (
    <View className="gap-3">
      <FieldLabel>Category</FieldLabel>
      <View className="flex-row flex-wrap gap-2">
        {active.map((c) => (
          <CategoryChip key={c.id} category={c} selected={c.id === value} onSelect={onChange} />
        ))}
        <Chip label="New category" leading="＋" dashed selected={creating} onPress={() => setCreating((v) => !v)} />
      </View>
      {creating && (
        <GlassCard radius={22} padding={16}>
          <CategoryForm
            budgetCurrency={budgetCurrency}
            submitLabel="Create & select"
            onCancel={() => setCreating(false)}
            onSubmit={(v) => {
              const res = addCategory({ ...v, monthlyLimit: v.limit, monthKey });
              if (res.ok) {
                onChange(res.value);
                setCreating(false);
              }
              return res;
            }}
          />
        </GlassCard>
      )}
    </View>
  );
});

const CategoryChip = memo(function CategoryChip({
  category,
  selected,
  onSelect,
}: {
  category: Category;
  selected: boolean;
  onSelect: (categoryId: string) => void;
}) {
  return (
    <Chip
      label={category.name}
      leading={category.icon}
      color={category.color}
      selected={selected}
      onPress={() => onSelect(category.id)}
    />
  );
});
