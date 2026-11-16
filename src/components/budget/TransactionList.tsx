import { useState } from 'react';
import { Text, View } from 'react-native';

import { INCOME_SOURCES } from '@/components/budget/ExtraIncomeSheet';
import { confirm } from '@/components/glass/ConfirmHost';
import { GlassCard } from '@/components/glass/GlassCard';
import { Touchable } from '@/components/Touchable';
import { useBudgetStore } from '@/store/useBudgetStore';
import { useTheme } from '@/theme/theme';
import type { Category, IncomeEvent, Transaction } from '@/types/models';
import { formatDayTime } from '@/utils/dates';
import { formatMoney } from '@/utils/money';

export interface TransactionListProps {
  transactions: readonly Transaction[];
  title?: string;
  /** Rows shown before the list is expanded. */
  limit?: number;
}

/** Recent activity; tap a row to review and delete it. */
export function TransactionList({ transactions, title = 'Recent activity', limit = 5 }: TransactionListProps) {
  const [expanded, setExpanded] = useState(false);
  const theme = useTheme();
  const categories = useBudgetStore((s) => s.categories);
  const incomeEvents = useBudgetStore((s) => s.incomeEvents);
  const deleteTransaction = useBudgetStore((s) => s.deleteTransaction);
  const catById = new Map(categories.map((c) => [c.id, c]));
  const incomeById = new Map(incomeEvents.map((e) => [e.id, e]));
  const sorted = [...transactions].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const shown = expanded ? sorted : sorted.slice(0, limit);
  const hiddenCount = sorted.length - limit;

  const confirmDelete = async (tx: Transaction) => {
    const category = tx.categoryId ? catById.get(tx.categoryId) : undefined;
    const income = tx.incomeEventId ? incomeById.get(tx.incomeEventId) : undefined;
    const ok = await confirm({
      title: tx.type === 'income' ? 'Delete this income?' : 'Delete this expense?',
      message:
        income && income.allocation.toSavings > 0
          ? 'The part of this income that went to savings will be taken back out of the savings pool.'
          : "This can't be undone.",
      preview: (
        <View style={{ backgroundColor: theme.track }} className="rounded-2xl px-4">
          <RowContent tx={tx} category={category} income={income} />
        </View>
      ),
      confirmLabel: 'Delete',
      destructive: true,
    });
    if (ok) deleteTransaction(tx.id);
  };

  return (
    <GlassCard>
      <Text accessibilityRole="header" style={{ color: theme.text }} className="mb-1 text-lg font-semibold">
        {title}
      </Text>
      {shown.length === 0 ? (
        <Text style={{ color: theme.textMuted }} className="text-sm">
          Nothing logged yet. Tap “Expense” or “Income” below to start.
        </Text>
      ) : (
        <View>
          {shown.map((tx, i) => (
            <Row
              key={tx.id}
              tx={tx}
              category={tx.categoryId ? catById.get(tx.categoryId) : undefined}
              income={tx.incomeEventId ? incomeById.get(tx.incomeEventId) : undefined}
              divider={i < shown.length - 1}
              onPress={() => void confirmDelete(tx)}
            />
          ))}
          {hiddenCount > 0 && (
            <Touchable
              onPress={() => setExpanded((v) => !v)}
              accessibilityRole="button"
              style={({ pressed }) => ({
                opacity: pressed ? 0.6 : 1,
                borderTopWidth: 1,
                borderTopColor: theme.track,
                paddingTop: 12,
                alignItems: 'center',
              })}
            >
              <Text style={{ color: theme.accent }} className="text-sm font-semibold">
                {expanded ? 'Show less' : `Show all (${hiddenCount} more)`}
              </Text>
            </Touchable>
          )}
        </View>
      )}
    </GlassCard>
  );
}

function Row({
  tx,
  category,
  income,
  divider,
  onPress,
}: {
  tx: Transaction;
  category?: Category;
  income?: IncomeEvent;
  divider: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Touchable
      onPress={onPress}
      onLongPress={onPress}
      accessibilityRole="button"
      accessibilityHint="Opens options to delete this entry"
      style={({ pressed }) => ({
        opacity: pressed ? 0.6 : 1,
        borderBottomWidth: divider ? 1 : 0,
        borderBottomColor: theme.track,
      })}
    >
      <RowContent tx={tx} category={category} income={income} />
    </Touchable>
  );
}

function RowContent({ tx, category, income }: { tx: Transaction; category?: Category; income?: IncomeEvent }) {
  const theme = useTheme();
  const isIncome = tx.type === 'income';
  const source = income ? INCOME_SOURCES.find((s) => s.key === income.source) : undefined;
  const icon = isIncome ? (source?.icon ?? '💰') : (category?.icon ?? '🏷️');
  const color = isIncome ? theme.positive : (category?.color ?? theme.accent);
  const title = isIncome ? tx.note || source?.label || 'Income' : tx.note || category?.name || 'Expense';
  const subtitle = isIncome
    ? income && income.allocation.toSavings > 0
      ? `${formatMoney(income.allocation.toSavings, income.allocation.currency)} to savings`
      : 'Added to budget'
    : category?.name;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
      <View style={{ backgroundColor: `${color}2E` }} className="h-10 w-10 items-center justify-center rounded-2xl">
        <Text style={{ fontSize: 18 }}>{icon}</Text>
      </View>
      <View className="flex-1">
        <Text style={{ color: theme.text }} className="text-[15px] font-semibold" numberOfLines={1}>
          {title}
        </Text>
        <Text style={{ color: theme.textMuted }} className="text-xs" numberOfLines={1}>
          {formatDayTime(tx.occurredAt)}
          {subtitle ? ` · ${subtitle}` : ''}
        </Text>
      </View>
      <Text
        style={{ color: isIncome ? theme.positive : theme.text, fontVariant: ['tabular-nums'] }}
        className="text-[15px] font-semibold"
      >
        {isIncome ? '+' : '−'}
        {formatMoney(tx.amount, tx.currency)}
      </Text>
    </View>
  );
}
