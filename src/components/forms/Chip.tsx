import { Text } from 'react-native';

import { Touchable } from '@/components/Touchable';

import { useTheme } from '@/theme/theme';
import { haptic } from '@/utils/haptics';

export interface ChipProps {
  label: string;
  leading?: string;
  selected?: boolean;
  /** Accent used for the selected state; defaults to the theme accent. */
  color?: string;
  onPress: () => void;
  onLongPress?: () => void;
  dashed?: boolean;
  accessibilityLabel?: string;
}

export function Chip({ label, leading, selected, color, onPress, onLongPress, dashed, accessibilityLabel }: ChipProps) {
  const theme = useTheme();
  const tint = color ?? theme.accent;
  return (
    <Touchable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      onLongPress={onLongPress}
      style={({ pressed }) => ({
        borderRadius: 999,
        borderWidth: 1,
        borderStyle: dashed ? 'dashed' : 'solid',
        borderColor: selected ? tint : theme.glass.border,
        backgroundColor: selected ? `${tint}33` : theme.glass.fill,
        paddingHorizontal: 14,
        height: 38,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        transform: [{ scale: pressed ? 0.95 : 1 }],
      })}
    >
      {leading ? <Text style={{ fontSize: 16 }}>{leading}</Text> : null}
      <Text style={{ color: theme.text }} className={selected ? 'text-sm font-bold' : 'text-sm font-medium'}>
        {label}
      </Text>
    </Touchable>
  );
}
