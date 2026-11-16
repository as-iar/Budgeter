import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddExpenseSheet } from '@/components/budget/AddExpenseSheet';
import { type DetectedPayment, DetectedPaymentsCard, useDetectedPayments } from '@/components/budget/DetectedPaymentsCard';
import { CategoryProgressList } from '@/components/budget/CategoryProgressList';
import { ExtraIncomeSheet } from '@/components/budget/ExtraIncomeSheet';
import { HeroBudgetCard } from '@/components/budget/HeroBudgetCard';
import { MonthlyLimitSheet } from '@/components/budget/MonthlyLimitSheet';
import { SavingsCard } from '@/components/budget/SavingsCard';
import { TransactionList } from '@/components/budget/TransactionList';
import { CurrencyStrip } from '@/components/forms/CurrencyStrip';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { LiquidBackground } from '@/components/glass/LiquidBackground';
import { useMonthSummary } from '@/store/selectors';
import { useBudgetStore } from '@/store/useBudgetStore';
import { useTheme } from '@/theme/theme';
import { currentMonthKey, monthLabel, shiftMonth } from '@/utils/dates';
import { crossRate } from '@/utils/money';

type SheetName = 'expense' | 'income' | 'limit' | null;

const GUTTER = 16;

export function DashboardScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const thisMonth = currentMonthKey();
  const [monthKey, setMonthKey] = useState(thisMonth);
  const [sheet, setSheet] = useState<SheetName>(null);
  const close = useCallback(() => setSheet(null), []);
  const detected = useDetectedPayments();
  const [adding, setAdding] = useState<DetectedPayment | null>(null);

  const summary = useMonthSummary(monthKey);
  const displayCurrency = useBudgetStore((s) => s.preferences.displayCurrency);
  const setPreference = useBudgetStore((s) => s.setPreference);
  const rates = useBudgetStore((s) => s.rates);
  const ratesStatus = useBudgetStore((s) => s.ratesStatus);
  const transactions = useBudgetStore((s) => s.transactions);
  const monthTx = useMemo(() => transactions.filter((t) => t.monthKey === monthKey), [transactions, monthKey]);

  const isCurrent = monthKey === thisMonth;
  const rate = crossRate(summary.currency, displayCurrency, rates);
  const rateLine =
    summary.currency === displayCurrency
      ? `Budget currency · ${displayCurrency}`
      : rate !== null
        ? `1 ${summary.currency} = ${rate.toFixed(rate < 1 ? 4 : 2)} ${displayCurrency}${
            ratesStatus === 'loading' ? ' · updating…' : ''
          }`
        : `No ${summary.currency}→${displayCurrency} rate yet, showing ${summary.currency}`;

  const DOCK_HEIGHT = 72;

  return (
    <LiquidBackground>
      <Animated.ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + DOCK_HEIGHT + 32,
          paddingHorizontal: GUTTER,
          gap: 16,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View className="flex-row items-center justify-between">
          <View className="flex-1">
            <Text style={{ color: theme.textMuted }} className="text-sm font-semibold">
              {isCurrent ? 'This month' : 'Looking back'}
            </Text>
            <Text accessibilityRole="header" style={{ color: theme.text }} className="text-3xl font-extrabold">
              {monthLabel(monthKey)}
            </Text>
          </View>
          <View className="flex-row gap-2">
            <GlassButton icon="pricetags-outline" accessibilityLabel="Categories" onPress={() => router.push('/categories')} />
            <GlassButton icon="settings-outline" accessibilityLabel="Settings" onPress={() => router.push('/settings')} />
          </View>
        </View>

        <View className="flex-row items-center gap-2">
          <GlassButton
            icon="chevron-back"
            size="sm"
            accessibilityLabel="Previous month"
            onPress={() => setMonthKey((k) => shiftMonth(k, -1))}
          />
          <GlassButton
            icon="chevron-forward"
            size="sm"
            accessibilityLabel="Next month"
            disabled={isCurrent}
            onPress={() => setMonthKey((k) => shiftMonth(k, 1))}
          />
          {!isCurrent && <GlassButton label="Today" size="sm" onPress={() => setMonthKey(thisMonth)} />}
        </View>

        {/* Display currency switcher */}
        <GlassCard padding={14} radius={24}>
          <Text style={{ color: theme.textMuted }} className="mb-3 text-[13px] font-medium">
            Show amounts in
          </Text>
          <CurrencyStrip value={displayCurrency} onChange={(c) => setPreference('displayCurrency', c)} inset={14} />
          <Text style={{ color: theme.textFaint }} className="mt-3 text-xs">
            {rateLine}
          </Text>
        </GlassCard>

        {isCurrent && (
          <DetectedPaymentsCard pending={detected.pending} onAdd={setAdding} onDismiss={detected.dismiss} />
        )}

        <Animated.View entering={FadeInDown.duration(400)}>
          <HeroBudgetCard summary={summary} isCurrentMonth={isCurrent} onEditLimit={() => setSheet('limit')} />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(60).duration(400)}>
          <CategoryProgressList summary={summary} onManage={() => router.push('/categories')} />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(120).duration(400)}>
          <TransactionList transactions={monthTx} />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(180).duration(400)}>
          <SavingsCard />
        </Animated.View>
      </Animated.ScrollView>

      {/* Floating action dock, within thumb reach on tall displays */}
      {isCurrent && (
        <View
          pointerEvents="box-none"
          style={{ position: 'absolute', left: GUTTER, right: GUTTER, bottom: insets.bottom + 12 }}
        >
          <GlassCard radius={36} padding={8} intensity={80}>
            <View className="flex-row gap-2">
              <GlassButton
                label="Expense"
                icon="remove-circle-outline"
                variant="primary"
                size="lg"
                style={{ flex: 1 }}
                onPress={() => setSheet('expense')}
              />
              <GlassButton
                label="Income"
                icon="add-circle-outline"
                size="lg"
                style={{ flex: 1 }}
                onPress={() => setSheet('income')}
              />
            </View>
          </GlassCard>
        </View>
      )}

      <AddExpenseSheet visible={sheet === 'expense'} onClose={close} />
      <AddExpenseSheet
        visible={adding !== null}
        onClose={() => setAdding(null)}
        prefill={
          adding
            ? { amount: adding.amount, currency: 'INR', note: adding.payee, occurredAt: new Date(adding.postedAt).toISOString() }
            : undefined
        }
        onSaved={() => adding && detected.dismiss(adding.id)}
      />
      <ExtraIncomeSheet visible={sheet === 'income'} onClose={close} />
      <MonthlyLimitSheet visible={sheet === 'limit'} onClose={close} monthKey={monthKey} />
    </LiquidBackground>
  );
}
