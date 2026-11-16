import { useCallback, useEffect, useState } from 'react';
import { AppState, Text, View } from 'react-native';

import { GlassButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { useTheme } from '@/theme/theme';
import { formatDayTime } from '@/utils/dates';
import { formatMoney } from '@/utils/money';

import { type DetectedPayment, paymentDetection } from '../../../modules/payment-notifications/src/PaymentNotificationsModule';

export type { DetectedPayment };

/** Payments the native listener saved, re-read whenever the app comes to the foreground. */
export function useDetectedPayments() {
  const [pending, setPending] = useState<DetectedPayment[]>(paymentDetection.getPending);
  const refresh = useCallback(() => setPending(paymentDetection.getPending()), []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [refresh]);

  const dismiss = useCallback(
    (id: string) => {
      paymentDetection.remove(id);
      refresh();
    },
    [refresh],
  );
  return { pending, dismiss };
}

/** Payments picked up from SMS / UPI app / bank email notifications, waiting to be categorised. */
export function DetectedPaymentsCard({
  pending,
  onAdd,
  onDismiss,
}: {
  pending: DetectedPayment[];
  onAdd: (p: DetectedPayment) => void;
  onDismiss: (id: string) => void;
}) {
  const theme = useTheme();
  if (pending.length === 0) return null;
  const sorted = [...pending].sort((a, b) => b.postedAt - a.postedAt);

  return (
    <GlassCard>
      <Text accessibilityRole="header" style={{ color: theme.text }} className="mb-1 text-lg font-semibold">
        Detected payments
      </Text>
      <Text style={{ color: theme.textMuted }} className="mb-3 text-xs">
        From your SMS, UPI and bank notifications. Add them or dismiss.
      </Text>
      <View className="gap-3">
        {sorted.map((p) => (
          <View key={p.id} className="flex-row items-center gap-3">
            <View className="flex-1">
              <Text style={{ color: theme.text }} className="text-[15px] font-semibold">
                {formatMoney(p.amount, 'INR')}
                {p.payee ? ` · ${p.payee}` : ''}
              </Text>
              <Text style={{ color: theme.textMuted }} className="text-xs" numberOfLines={1}>
                {formatDayTime(new Date(p.postedAt).toISOString())}
              </Text>
            </View>
            <GlassButton label="Add" size="sm" variant="primary" onPress={() => onAdd(p)} />
            <GlassButton
              icon="close"
              size="sm"
              accessibilityLabel={`Dismiss ${formatMoney(p.amount, 'INR')}`}
              onPress={() => onDismiss(p.id)}
            />
          </View>
        ))}
      </View>
    </GlassCard>
  );
}
