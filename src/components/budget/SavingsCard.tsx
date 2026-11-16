import { Text, View } from 'react-native';

import { ProgressBar } from '@/components/budget/ProgressBar';
import { GlassCard } from '@/components/glass/GlassCard';
import { useBudgetStore } from '@/store/useBudgetStore';
import { useTheme } from '@/theme/theme';
import { formatMoney } from '@/utils/money';

export function SavingsCard() {
  const theme = useTheme();
  const pools = useBudgetStore((s) => s.savingsPools);

  return (
    <GlassCard>
      <Text accessibilityRole="header" style={{ color: theme.text }} className="mb-3 text-lg font-bold">
        Savings pools
      </Text>
      <View className="gap-4">
        {pools.map((p) => (
          <View key={p.id} className="gap-2">
            <View className="flex-row items-center gap-3">
              <Text style={{ fontSize: 20 }}>{p.icon}</Text>
              <Text style={{ color: theme.text }} className="flex-1 text-[15px] font-semibold">
                {p.name}
              </Text>
              <Text style={{ color: theme.text }} className="text-[15px] font-bold">
                {formatMoney(p.balance, p.currency)}
              </Text>
            </View>
            {p.target !== null && p.target > 0 && <ProgressBar progress={p.balance / p.target} color={p.color} height={6} />}
          </View>
        ))}
      </View>
    </GlassCard>
  );
}
