import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/theme';

export interface ProgressBarProps {
  /** 0..1+; clamped for display. */
  progress: number;
  color: string;
  height?: number;
  /** Optional marker (0..1) showing where spending "should" be by today. */
  marker?: number | null;
}

export function ProgressBar({ progress, color, height = 8, marker }: ProgressBarProps) {
  const theme = useTheme();
  const value = useSharedValue(0);

  useEffect(() => {
    value.value = withTiming(Math.min(1, Math.max(0, progress)), {
      duration: 700,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress, value]);

  const fill = useAnimatedStyle(() => ({ width: `${value.value * 100}%` }));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(Math.min(1, progress) * 100) }}
      style={{ height, borderRadius: height / 2, backgroundColor: theme.track }}
      className="w-full overflow-hidden"
    >
      <Animated.View
        style={[
          fill,
          { height, borderRadius: height / 2, backgroundColor: color },
        ]}
      />
      {marker != null && marker > 0 && marker < 1 && (
        <View
          style={{
            position: 'absolute',
            left: `${marker * 100}%`,
            top: 0,
            bottom: 0,
            width: 2,
            backgroundColor: theme.text,
            opacity: 0.55,
          }}
        />
      )}
    </View>
  );
}
