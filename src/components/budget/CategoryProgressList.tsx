import { Pressable, Text, View } from 'react-native';

import { ProgressBar } from '@/components/budget/ProgressBar';
import { GlassCard } from '@/components/glass/GlassCard';
import { useDisplayConverter } from '@/store/selectors';
import { statusColor, useTheme } from '@/theme/theme';
import type { CategorySummary, MonthSummary } from '@/utils/budgetMath';
import { monthProgress } from '@/utils/dates';

export interface CategoryProgressListProps {
  summary: MonthSummary;
  onManage: () => void;
}

export function CategoryProgressList({ summary, onManage }: CategoryProgressListProps) {
  const theme = useTheme();
  const { format } = useDisplayConverter(summary.currency);
  const pace = monthProgress(summary.monthKey);
  const rows = summary.categories.filter((c) => c.spent > 0 || c.limit !== null);
  const unassigned = summary.masterLimit - summary.allocatedToCategories;

  return (
    <GlassCard>
      <View className="mb-4 flex-row items-center justify-between">
        <Text accessibilityRole="header" style={{ color: theme.text }} className="text-lg font-bold">
          Categories
        </Text>
        <Pressable accessibilityRole="button" onPress={onManage} hitSlop={12}>
          <Text style={{ color: theme.accent }} className="text-sm font-semibold">
            Manage
          </Text>
        </Pressable>
      </View>

      {rows.length === 0 ? (
        <Text style={{ color: theme.textMuted }} className="text-sm">
          No spending yet this month. Set category limits under Manage, or add a custom category when logging an
          expense.
        </Text>
      ) : (
        <View className="gap-5">
          {rows.map((row) => (
            <CategoryRow key={row.category.id} row={row} format={format} pace={pace} />
          ))}
        </View>
      )}

      {summary.masterLimit > 0 && summary.allocatedToCategories > 0 && (
        <Text style={{ color: unassigned < 0 ? theme.warning : theme.textFaint }} className="mt-5 text-xs">
          {unassigned >= 0
            ? `${format(unassigned)} of your limit isn't assigned to a category.`
            : `Category limits exceed your monthly limit by ${format(-unassigned)}.`}
        </Text>
      )}
    </GlassCard>
  );
}

function CategoryRow({
  row,
  format,
  pace,
}: {
  row: CategorySummary;
  format: (minor: number) => string;
  pace: number;
}) {
  const theme = useTheme();
  const { category, spent, limit, utilization, share, status } = row;
  const barColor = utilization === null ? category.color : status === 'healthy' ? category.color : statusColor(theme, status);
  return (
    <View className="gap-2" accessible accessibilityLabel={`${category.name}: ${format(spent)} spent${limit !== null ? ` of ${format(limit)}` : ''}`}>
      <View className="flex-row items-center gap-3">
        <View style={{ backgroundColor: `${category.color}2E` }} className="h-9 w-9 items-center justify-center rounded-xl">
          <Text style={{ fontSize: 18 }}>{category.icon}</Text>
        </View>
        <View className="flex-1">
          <Text style={{ color: theme.text }} className="text-[15px] font-semibold" numberOfLines={1}>
            {category.name}
            {category.archived ? ' (archived)' : ''}
          </Text>
          <Text style={{ color: theme.textMuted }} className="text-xs">
            {limit !== null ? `${format(Math.max(0, limit - spent))} left` : `${Math.round(share * 100)}% of spending`}
          </Text>
        </View>
        <Text style={{ color: theme.text }} className="text-[15px] font-bold">
          {format(spent)}
          {limit !== null && <Text style={{ color: theme.textFaint }} className="text-xs font-medium">{` / ${format(limit)}`}</Text>}
        </Text>
      </View>
      <ProgressBar progress={utilization ?? share} color={barColor} marker={limit !== null ? pace : null} />
    </View>
  );
}
