import { useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform, ScrollView, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '@/components/forms/Chip';
import { FieldLabel, GlassTextInput } from '@/components/forms/Field';
import { notify } from '@/components/glass/ConfirmHost';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { LiquidBackground } from '@/components/glass/LiquidBackground';
import { ScreenHeader } from '@/components/ScreenHeader';
import { openErApiProvider } from '@/services/exchangeRates';
import { CATEGORY_COLORS } from '@/store/defaults';
import { useBudgetStore } from '@/store/useBudgetStore';
import { useTheme } from '@/theme/theme';
import type { ThemePreference } from '@/types/models';
import { formatMoney, parseAmountInput } from '@/utils/money';

import { paymentDetection } from '../../modules/payment-notifications/src/PaymentNotificationsModule';

const THEMES: { key: ThemePreference; label: string }[] = [
  { key: 'system', label: 'System' },
  { key: 'dark', label: 'Dark' },
  { key: 'light', label: 'Light' },
];

const POOL_ICONS = ['🏦', '🛟', '✈️', '🏡', '🚗', '🎓', '💍', '📈'] as const;

export function SettingsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const prefs = useBudgetStore((s) => s.preferences);
  const rates = useBudgetStore((s) => s.rates);
  const ratesStatus = useBudgetStore((s) => s.ratesStatus);
  const ratesError = useBudgetStore((s) => s.ratesError);
  const pools = useBudgetStore((s) => s.savingsPools);
  const { setPreference, refreshRates, addSavingsPool, removeSavingsPool } = useBudgetStore.getState();

  const [poolName, setPoolName] = useState('');
  const [poolTarget, setPoolTarget] = useState('');
  const [poolIcon, setPoolIcon] = useState<string>(POOL_ICONS[0]);

  const createPool = () => {
    const target = poolTarget.trim() ? parseAmountInput(poolTarget, prefs.displayCurrency) : null;
    if (poolTarget.trim() && target === null)
      return void notify('Invalid target', 'Enter the target as a number, for example 50000.');
    addSavingsPool(poolName, poolIcon, CATEGORY_COLORS[(pools.length * 3) % CATEGORY_COLORS.length]!, target);
    setPoolName('');
    setPoolTarget('');
  };

  const [detectOn, setDetectOn] = useState(paymentDetection.hasAccess);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setDetectOn(paymentDetection.hasAccess()));
    return () => sub.remove();
  }, []);
  const toggleDetection = async () => {
    // Reminders need the app's own notification permission (Android 13+).
    if (Platform.OS === 'android' && Platform.Version >= 33)
      await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    // Notification access can only be switched in system settings, both on and off.
    paymentDetection.openAccessSettings();
  };

  const ratesLine = rates.updatedAt
    ? `Updated ${new Date(rates.updatedAt).toLocaleString()} · ${Object.keys(rates.rates).length} currencies`
    : 'Not downloaded yet, only same-currency amounts can be shown.';

  return (
    <LiquidBackground>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 32,
          paddingHorizontal: 16,
          gap: 16,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader title="Settings" />

        <GlassCard>
          <View className="gap-4">
            <FieldLabel>Appearance</FieldLabel>
            <View className="flex-row gap-2">
              {THEMES.map((t) => (
                <Chip
                  key={t.key}
                  label={t.label}
                  selected={prefs.theme === t.key}
                  onPress={() => setPreference('theme', t.key)}
                />
              ))}
            </View>
            <ToggleRow
              title="Reduce transparency"
              body="Solid cards instead of blur. Higher contrast and lighter on the battery."
              value={prefs.reduceTransparency}
              onChange={(v) => setPreference('reduceTransparency', v)}
            />
            <ToggleRow
              title="Haptic feedback"
              body="Subtle vibrations on taps and saves."
              value={prefs.haptics}
              onChange={(v) => setPreference('haptics', v)}
            />
          </View>
        </GlassCard>

        {paymentDetection.available && (
          <GlassCard>
            <View className="gap-3">
              <FieldLabel>Payment detection</FieldLabel>
              <ToggleRow
                title="Detect payments from notifications"
                body="Reads bank SMS, UPI app and bank email notifications on this phone, then reminds you to add each payment. Duplicates for the same payment are merged. Nothing leaves the device."
                value={detectOn}
                onChange={() => void toggleDetection()}
              />
            </View>
          </GlassCard>
        )}

        <GlassCard>
          <View className="gap-3">
            <FieldLabel>Exchange rates</FieldLabel>
            <Text style={{ color: theme.text }} className="text-[15px]">
              {ratesLine}
            </Text>
            <Text style={{ color: theme.textFaint }} className="text-xs">
              Source: {openErApiProvider.name}. Refreshed automatically every 12 hours when online; cached rates are
              used offline.
            </Text>
            {ratesStatus === 'error' && ratesError && (
              <Text style={{ color: theme.danger }} className="text-sm">
                {ratesError}
              </Text>
            )}
            <GlassButton
              label={ratesStatus === 'loading' ? 'Updating…' : 'Refresh now'}
              icon="refresh"
              disabled={ratesStatus === 'loading'}
              onPress={() => void refreshRates(true)}
            />
          </View>
        </GlassCard>

        <GlassCard>
          <View className="gap-4">
            <FieldLabel>Savings pools</FieldLabel>
            {pools.map((p) => (
              <View key={p.id} className="flex-row items-center gap-3">
                <Text style={{ fontSize: 20 }}>{p.icon}</Text>
                <View className="flex-1">
                  <Text style={{ color: theme.text }} className="text-[15px] font-semibold">
                    {p.name}
                  </Text>
                  <Text style={{ color: theme.textMuted }} className="text-xs">
                    {formatMoney(p.balance, p.currency)}
                    {p.target ? ` of ${formatMoney(p.target, p.currency)}` : ''}
                  </Text>
                </View>
                <GlassButton
                  icon="trash-outline"
                  size="sm"
                  accessibilityLabel={`Remove ${p.name}`}
                  onPress={() => {
                    const res = removeSavingsPool(p.id);
                    if (!res.ok) void notify("Can't remove this pool", res.error);
                  }}
                />
              </View>
            ))}
            <View className="flex-row flex-wrap gap-2">
              {POOL_ICONS.map((i) => (
                <Chip
                  key={i}
                  label=""
                  leading={i}
                  selected={poolIcon === i}
                  onPress={() => setPoolIcon(i)}
                  accessibilityLabel={`Icon ${i}`}
                />
              ))}
            </View>
            <GlassTextInput
              value={poolName}
              onChangeText={setPoolName}
              placeholder="New pool name, e.g. Holiday"
              maxLength={32}
            />
            <GlassTextInput
              value={poolTarget}
              onChangeText={setPoolTarget}
              placeholder={`Target in ${prefs.displayCurrency} (optional)`}
              keyboardType="decimal-pad"
            />
            <GlassButton label="Add savings pool" icon="add" disabled={!poolName.trim()} onPress={createPool} />
          </View>
        </GlassCard>

        <Text style={{ color: theme.textFaint }} className="px-2 text-center text-xs">
          All data stays on this device (MMKV storage). Nothing is uploaded.
        </Text>
      </ScrollView>
    </LiquidBackground>
  );
}

function ToggleRow({
  title,
  body,
  value,
  onChange,
}: {
  title: string;
  body: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const theme = useTheme();
  return (
    <View className="flex-row items-center gap-3">
      <View className="flex-1">
        <Text style={{ color: theme.text }} className="text-[15px] font-semibold">
          {title}
        </Text>
        <Text style={{ color: theme.textMuted }} className="text-xs">
          {body}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={title}
        trackColor={{ true: theme.accent, false: theme.track }}
        thumbColor="#FFFFFF"
      />
    </View>
  );
}
