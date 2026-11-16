import { useCallback, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Touchable } from '@/components/Touchable';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryForm } from '@/components/forms/CategoryForm';
import { confirm } from '@/components/glass/ConfirmHost';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { LiquidBackground } from '@/components/glass/LiquidBackground';
import { GlassSheet } from '@/components/glass/GlassSheet';
import { ScreenHeader } from '@/components/ScreenHeader';
import { useBudget, useMonthSummary } from '@/store/selectors';
import { useBudgetStore } from '@/store/useBudgetStore';
import { useTheme } from '@/theme/theme';
import type { Category } from '@/types/models';
import { currentMonthKey, monthLabel } from '@/utils/dates';
import { formatMoney } from '@/utils/money';

type Editing = { mode: 'new' } | { mode: 'edit'; category: Category } | null;

export function CategoriesScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const monthKey = currentMonthKey();
  const summary = useMonthSummary(monthKey);
  const categories = useBudgetStore((s) => s.categories);
  const budget = useBudget(monthKey);
  const { addCategory, updateCategory, setCategoryLimit, setCategoryArchived, removeCategory } = useBudgetStore.getState();
  const [editing, setEditing] = useState<Editing>(null);
  const close = useCallback(() => setEditing(null), []);

  const spentById = useMemo(() => new Map(summary.categories.map((c) => [c.category.id, c.spent])), [summary]);
  const active = categories.filter((c) => !c.archived);
  const archived = categories.filter((c) => c.archived);

  const confirmRemove = async (c: Category) => {
    const ok = await confirm({
      title: `Remove “${c.name}”?`,
      message: c.isCustom
        ? "If it hasn't been used it's deleted. If it has entries, it's archived instead so past months stay accurate."
        : "Built-in categories are archived. You can restore them any time.",
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (ok) {
      removeCategory(c.id);
      close();
    }
  };

  return (
    <LiquidBackground>
      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32, paddingHorizontal: 16, gap: 16 }}
      >
        <ScreenHeader
          title="Categories"
          subtitle={`Limits for ${monthLabel(monthKey)} · ${budget.currency}`}
          right={<GlassButton icon="add" variant="primary" accessibilityLabel="New category" onPress={() => setEditing({ mode: 'new' })} />}
        />

        <GlassCard padding={8}>
          {active.map((c, i) => (
            <CategoryItem
              key={c.id}
              category={c}
              limitText={
                budget.categoryLimits[c.id] !== undefined
                  ? formatMoney(budget.categoryLimits[c.id]!, budget.currency)
                  : 'No limit'
              }
              spentText={formatMoney(spentById.get(c.id) ?? 0, budget.currency)}
              divider={i < active.length - 1}
              onPress={() => setEditing({ mode: 'edit', category: c })}
            />
          ))}
        </GlassCard>

        <Text style={{ color: theme.textFaint }} className="px-2 text-xs">
          Custom categories you create, here or while adding an expense, are saved on this device and show up in every
          category picker from then on.
        </Text>

        {archived.length > 0 && (
          <GlassCard>
            <Text style={{ color: theme.text }} className="mb-2 text-lg font-bold">
              Archived
            </Text>
            {archived.map((c) => (
              <View key={c.id} className="flex-row items-center gap-3 py-2">
                <Text style={{ fontSize: 18 }}>{c.icon}</Text>
                <Text style={{ color: theme.textMuted }} className="flex-1 text-[15px]">
                  {c.name}
                </Text>
                <GlassButton label="Restore" size="sm" onPress={() => setCategoryArchived(c.id, false)} />
              </View>
            ))}
          </GlassCard>
        )}
      </ScrollView>

      <GlassSheet
        visible={editing !== null}
        onClose={close}
        title={editing?.mode === 'edit' ? 'Edit category' : 'New category'}
      >
        {editing?.mode === 'new' && (
          <CategoryForm
            budgetCurrency={budget.currency}
            submitLabel="Create"
            onCancel={close}
            onSubmit={(v) => {
              const res = addCategory({ ...v, monthlyLimit: v.limit, monthKey });
              if (res.ok) close();
              return res;
            }}
          />
        )}
        {editing?.mode === 'edit' && (
          <>
            <CategoryForm
              key={editing.category.id}
              budgetCurrency={budget.currency}
              initial={{ ...editing.category, limit: budget.categoryLimits[editing.category.id] ?? null }}
              submitLabel="Save"
              onCancel={close}
              onSubmit={(v) => {
                const res = updateCategory(editing.category.id, { name: v.name, icon: v.icon, color: v.color });
                if (res.ok) {
                  setCategoryLimit(monthKey, editing.category.id, v.limit);
                  close();
                }
                return res;
              }}
            />
            <GlassButton
              label={editing.category.isCustom ? 'Delete category' : 'Archive category'}
              icon="trash-outline"
              variant="danger"
              onPress={() => void confirmRemove(editing.category)}
            />
          </>
        )}
      </GlassSheet>
    </LiquidBackground>
  );
}

function CategoryItem({
  category,
  limitText,
  spentText,
  divider,
  onPress,
}: {
  category: Category;
  limitText: string;
  spentText: string;
  divider: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Touchable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${category.name}`}
      style={({ pressed }) => ({
        opacity: pressed ? 0.7 : 1,
        borderBottomWidth: divider ? 1 : 0,
        borderBottomColor: theme.track,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 12,
        paddingVertical: 12,
      })}
    >
      <View style={{ backgroundColor: `${category.color}2E` }} className="h-10 w-10 items-center justify-center rounded-2xl">
        <Text style={{ fontSize: 18 }}>{category.icon}</Text>
      </View>
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text style={{ color: theme.text }} className="text-[15px] font-semibold" numberOfLines={1}>
            {category.name}
          </Text>
          {category.isCustom && (
            <View style={{ backgroundColor: `${theme.accent}33` }} className="rounded-full px-2 py-0.5">
              <Text style={{ color: theme.accent }} className="text-[11px] font-semibold">
                Custom
              </Text>
            </View>
          )}
        </View>
        <Text style={{ color: theme.textMuted }} className="text-xs">
          {spentText} spent · {limitText}
        </Text>
      </View>
      <Text style={{ color: theme.textFaint }} className="text-lg">
        ›
      </Text>
    </Touchable>
  );
}
