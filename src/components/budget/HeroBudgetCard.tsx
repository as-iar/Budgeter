import { Text, View } from 'react-native';

import { ProgressRing } from '@/components/budget/ProgressRing';
import { Segmented } from '@/components/forms/Segmented';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { useDisplayConverter } from '@/store/selectors';
import { useBudgetStore } from '@/store/useBudgetStore';
import { statusColor, useTheme } from '@/theme/theme';
import type { HeroView } from '@/types/models';
import { statusFor, type MonthSummary } from '@/utils/budgetMath';
import { monthLabel, shiftMonth } from '@/utils/dates';

export interface HeroBudgetCardProps {
  summary: MonthSummary;
  isCurrentMonth: boolean;
  onEditLimit: () => void;
}

const VIEWS: { value: HeroView; label: string }[] = [
  { value: 'month', label: 'Month' },
  { value: 'today', label: 'Today' },
];

export function HeroBudgetCard({ summary, isCurrentMonth, onEditLimit }: HeroBudgetCardProps) {
  const theme = useTheme();
  const { format } = useDisplayConverter(summary.currency);
  const storedView = useBudgetStore((s) => s.preferences.heroView ?? 'month');
  const setPreference = useBudgetStore((s) => s.setPreference);
  // "Today" only makes sense while browsing the current month.
  const view: HeroView = isCurrentMonth ? storedView : 'month';

  if (summary.masterLimit === 0 && summary.extraToBudget === 0 && summary.carriedIn === 0) {
    return (
      <GlassCard>
        <View className="items-center gap-3 py-4">
          <Text style={{ color: theme.text }} className="text-center text-xl font-semibold">
            Set your monthly spending limit
          </Text>
          <Text style={{ color: theme.textMuted }} className="text-center text-sm">
            Category caps, daily budgets and pacing all build on this number.
          </Text>
          <GlassButton label="Set limit" variant="primary" onPress={onEditLimit} />
          {summary.spent > 0 && (
            <Text style={{ color: theme.textMuted }} className="text-sm">
              Spent so far: {format(summary.spent)}
            </Text>
          )}
        </View>
      </GlassCard>
    );
  }

  return (
    <GlassCard padding={22}>
      <View className="items-center gap-5">
        {isCurrentMonth && (
          <Segmented options={VIEWS} value={view} onChange={(v) => setPreference('heroView', v)} />
        )}
        {view === 'today' ? (
          <TodayView summary={summary} format={format} />
        ) : (
          <MonthView summary={summary} format={format} isCurrentMonth={isCurrentMonth} />
        )}

        {summary.unconvertedCount > 0 && (
          <Text style={{ color: theme.warning }} className="text-center text-xs">
            {summary.unconvertedCount} item(s) skipped, missing exchange rate. Refresh rates in Settings.
          </Text>
        )}

        <View className="w-full flex-row items-center justify-between">
          <Text style={{ color: theme.textFaint }} className="text-xs">
            {summary.rollover === 'reset'
              ? 'Fresh start each month'
              : summary.rollover === 'carryover'
                ? 'Carries over leftovers'
                : 'Carries over leftovers and overspending'}
          </Text>
          <GlassButton label="Edit budget" size="sm" onPress={onEditLimit} />
        </View>
      </View>
    </GlassCard>
  );
}

type Format = (minor: number, opts?: { showPlus?: boolean }) => string;

function MonthView({
  summary,
  format,
  isCurrentMonth,
}: {
  summary: MonthSummary;
  format: Format;
  isCurrentMonth: boolean;
}) {
  const theme = useTheme();
  const color = statusColor(theme, summary.status);
  const over = summary.remaining < 0;
  const pct = Math.round(summary.utilization * 100);
  const paceAhead = summary.paceDelta > 0;
  const prevMonth = monthLabel(shiftMonth(summary.monthKey, -1));

  return (
    <>
      <ProgressRing progress={summary.utilization} color={color} size={212} accessibilityLabel={`${pct}% of budget used`}>
        <Text style={{ color: theme.textMuted }} className="text-[13px] font-medium">
          {over ? 'Over budget by' : 'Left this month'}
        </Text>
        <Amount value={format(Math.abs(summary.remaining))} color={over ? theme.danger : theme.text} />
        <Text style={{ color: theme.textMuted }} className="mt-1 text-sm">
          {pct}% used
        </Text>
      </ProgressRing>

      <View className="w-full flex-row">
        <Stat label="Spent" value={format(summary.spent)} />
        <Stat label="Budget" value={format(summary.effectiveLimit)} align="center" />
        <Stat label="Today" value={isCurrentMonth ? format(summary.leftToday) : '-'} align="right" />
      </View>

      {(summary.extraToBudget > 0 || summary.carriedIn !== 0) && (
        <View className="items-center gap-1">
          {summary.carriedIn !== 0 && (
            <Text style={{ color: theme.textMuted }} className="text-sm">
              {summary.carriedIn > 0
                ? `${format(summary.carriedIn, { showPlus: true })} carried over from ${prevMonth}`
                : `${format(-summary.carriedIn)} overspend from ${prevMonth} deducted`}
            </Text>
          )}
          {summary.extraToBudget > 0 && (
            <Text style={{ color: theme.textMuted }} className="text-sm">
              Includes {format(summary.extraToBudget, { showPlus: true })} extra income
            </Text>
          )}
        </View>
      )}

      {isCurrentMonth && summary.effectiveLimit > 0 && (
        <Note tone={paceAhead ? theme.warning : theme.positive}>
          {paceAhead
            ? `${format(summary.paceDelta)} ahead of an even pace. Easing off for a few days will balance it.`
            : `${format(-summary.paceDelta)} under an even pace, with ${summary.daysLeft} day${summary.daysLeft === 1 ? '' : 's'} to go.`}
        </Note>
      )}
    </>
  );
}

function TodayView({ summary, format }: { summary: MonthSummary; format: Format }) {
  const theme = useTheme();
  const allowance = summary.dailyAllowance;
  const used = allowance > 0 ? summary.spentToday / allowance : summary.spentToday > 0 ? 1 : 0;
  const over = summary.leftToday < 0;
  const color = statusColor(theme, statusFor(used));
  const tomorrowDelta = summary.tomorrowAllowance - allowance;

  return (
    <>
      <ProgressRing
        progress={used}
        color={color}
        size={212}
        accessibilityLabel={`${format(Math.abs(summary.leftToday))} ${over ? 'over' : 'left'} today`}
      >
        <Text style={{ color: theme.textMuted }} className="text-[13px] font-medium">
          {over ? 'Over today by' : 'Left today'}
        </Text>
        <Amount value={format(Math.abs(summary.leftToday))} color={over ? theme.danger : theme.text} />
        <Text style={{ color: theme.textMuted }} className="mt-1 text-sm">
          of {format(allowance)}
        </Text>
      </ProgressRing>

      <View className="w-full flex-row">
        <Stat label="Spent today" value={format(summary.spentToday)} />
        <Stat label="Left this month" value={format(summary.remaining)} align="center" />
        <Stat label="Days left" value={String(summary.daysLeft)} align="right" />
      </View>

      {summary.daysLeft > 1 && (
        <Note tone={tomorrowDelta >= 0 ? theme.positive : theme.warning}>
          {tomorrowDelta < 0
            ? `Today's overspend lowers each remaining day to ${format(summary.tomorrowAllowance)}.`
            : summary.spentToday === 0
              ? `Spend nothing today and tomorrow's budget rises to ${format(summary.tomorrowAllowance)}.`
              : `If you stop here, tomorrow's budget is ${format(summary.tomorrowAllowance)}.`}
        </Note>
      )}
    </>
  );
}

function Amount({ value, color }: { value: string; color: string }) {
  return (
    <Text
      style={{ color, fontVariant: ['tabular-nums'] }}
      className="mt-1 px-6 text-[32px] font-semibold"
      adjustsFontSizeToFit
      numberOfLines={1}
    >
      {value}
    </Text>
  );
}

function Note({ tone, children }: { tone: string; children: string }) {
  const theme = useTheme();
  return (
    <View style={{ backgroundColor: `${tone}14`, borderColor: `${tone}33` }} className="w-full rounded-2xl border px-4 py-3">
      <Text style={{ color: theme.text }} className="text-center text-sm leading-5">
        {children}
      </Text>
    </View>
  );
}

function Stat({ label, value, align = 'left' }: { label: string; value: string; align?: 'left' | 'center' | 'right' }) {
  const theme = useTheme();
  const items = align === 'left' ? 'items-start' : align === 'center' ? 'items-center' : 'items-end';
  return (
    <View className={`flex-1 gap-1 ${items}`}>
      <Text style={{ color: theme.textMuted }} className="text-[13px]">
        {label}
      </Text>
      <Text
        style={{ color: theme.text, fontVariant: ['tabular-nums'] }}
        className="text-base font-semibold"
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>
    </View>
  );
}
