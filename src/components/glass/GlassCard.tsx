import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useBlurTarget } from '@/components/glass/GlassContext';
import { useBudgetStore } from '@/store/useBudgetStore';
import { useTheme } from '@/theme/theme';

export interface GlassCardProps {
  children?: ReactNode;
  /** Corner radius; One UI-friendly default. */
  radius?: number;
  padding?: number;
  /** Blur strength 1–100. Defaults to the theme's value. */
  intensity?: number;
  /** Optional colour glow bleeding through the glass (e.g. category colour). */
  glowColor?: string;
  /** Force an opaque surface regardless of the user's transparency setting. */
  solid?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  className?: string;
  testID?: string;
}

/**
 * The core "liquid glass" surface: backdrop blur + translucent tint + a
 * specular top sheen + a hairline light border. Falls back to a solid surface
 * when the user enables "Reduce transparency" for contrast or battery.
 */
export function GlassCard({
  children,
  radius = 28,
  padding = 20,
  intensity,
  glowColor,
  solid,
  style,
  contentStyle,
  className,
  testID,
}: GlassCardProps) {
  const theme = useTheme();
  const blurTarget = useBlurTarget();
  const reduceTransparency = useBudgetStore((s) => s.preferences.reduceTransparency);
  const opaque = solid || reduceTransparency || (Platform.OS === 'android' && !blurTarget);

  return (
    <View
      testID={testID}
      className={className}
      style={[
        styles.shell,
        {
          borderRadius: radius,
          borderColor: theme.glass.border,
          backgroundColor: opaque ? theme.glass.solid : 'transparent',
        },
        style,
      ]}
    >
      {!opaque && (
        <>
          <BlurView
            blurTarget={blurTarget ?? undefined}
            blurMethod="dimezisBlurViewSdk31Plus"
            intensity={intensity ?? theme.glass.blurIntensity}
            tint={theme.glass.blurTint}
            style={StyleSheet.absoluteFill}
          />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: theme.glass.fill }]} />
        </>
      )}
      {glowColor && (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              experimental_backgroundImage: `radial-gradient(circle at 100% 0%, ${glowColor}${
                theme.dark ? '40' : '30'
              } 0%, transparent 65%)`,
            },
          ]}
        />
      )}
      <LinearGradient
        pointerEvents="none"
        colors={theme.glass.sheen}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={[styles.sheen, { borderTopLeftRadius: radius, borderTopRightRadius: radius }]}
      />
      <View style={[{ padding }, contentStyle]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth * 2,
  },
  sheen: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: '45%',
  },
});
