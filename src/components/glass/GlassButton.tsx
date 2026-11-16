import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';
import { Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { Touchable } from '@/components/Touchable';

import { GlassCard } from '@/components/glass/GlassCard';
import { useTheme } from '@/theme/theme';
import { haptic } from '@/utils/haptics';

type IconName = ComponentProps<typeof Ionicons>['name'];

export interface GlassButtonProps {
  label?: string;
  icon?: IconName;
  onPress: () => void;
  /** `primary` is a filled accent pill; `glass` is a translucent pill. */
  variant?: 'primary' | 'glass' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

const SIZES = {
  sm: { h: 36, px: 14, font: 13, icon: 16 },
  md: { h: 46, px: 18, font: 15, icon: 18 },
  lg: { h: 56, px: 24, font: 17, icon: 22 },
} as const;

export function GlassButton({
  label,
  icon,
  onPress,
  variant = 'glass',
  size = 'md',
  disabled,
  style,
  accessibilityLabel,
}: GlassButtonProps) {
  const theme = useTheme();
  const s = SIZES[size];
  const filled = variant !== 'glass';
  const bg = variant === 'danger' ? theme.danger : theme.accent;
  const fg = variant === 'primary' ? theme.onAccent : variant === 'danger' ? '#FFFFFF' : theme.text;

  const content = (
    <View
      style={{ height: s.h, paddingHorizontal: label ? s.px : 0, width: label ? undefined : s.h }}
      className="flex-row items-center justify-center gap-2"
    >
      {icon && <Ionicons name={icon} size={s.icon} color={fg} />}
      {label && (
        <Text style={{ color: fg, fontSize: s.font }} className="font-semibold">
          {label}
        </Text>
      )}
    </View>
  );

  return (
    <Touchable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        { opacity: disabled ? 0.4 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] },
        style,
      ]}
    >
      {filled ? (
        <View
          style={{
            backgroundColor: bg,
            borderRadius: s.h / 2,
          }}
        >
          {content}
        </View>
      ) : (
        <GlassCard radius={s.h / 2} padding={0}>
          {content}
        </GlassCard>
      )}
    </Touchable>
  );
}
