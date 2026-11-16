import { Text, View } from 'react-native';

import { Touchable } from '@/components/Touchable';
import { useTheme } from '@/theme/theme';
import { haptic } from '@/utils/haptics';

export interface SegmentedProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Compact pill switch, e.g. Month / Today. */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  const theme = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={{ backgroundColor: theme.track, borderRadius: 999, padding: 3, flexDirection: 'row' }}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Touchable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            onPress={() => {
              if (selected) return;
              haptic.tap();
              onChange(o.value);
            }}
            style={{
              borderRadius: 999,
              paddingHorizontal: 18,
              paddingVertical: 7,
              backgroundColor: selected ? theme.glass.solid : 'transparent',
              borderWidth: 1,
              borderColor: selected ? theme.glass.border : 'transparent',
            }}
          >
            <Text style={{ color: selected ? theme.text : theme.textMuted }} className="text-sm font-medium">
              {o.label}
            </Text>
          </Touchable>
        );
      })}
    </View>
  );
}
