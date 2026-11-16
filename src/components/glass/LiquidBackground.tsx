import { BlurTargetView } from 'expo-blur';
import { useRef, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { BlurTargetContext } from '@/components/glass/GlassContext';
import { useTheme } from '@/theme/theme';

interface LiquidBackgroundProps {
  children: ReactNode;
}

/**
 * Full-screen ambient backdrop (true black on AMOLED) with soft colour orbs.
 * The orbs are deliberately static: anything animating behind a blur forces
 * the blur to recompute every frame, which costs battery at 120 Hz.
 * Glass surfaces rendered in `children` blur this layer via context.
 */
export function LiquidBackground({ children }: LiquidBackgroundProps) {
  const theme = useTheme();
  const targetRef = useRef<View | null>(null);
  const { width, height } = useWindowDimensions();
  const orb = width * 1.1;
  const [a, b, c] = theme.orbs;
  const alpha = theme.dark ? 'AA' : 'CC';

  return (
    <BlurTargetContext.Provider value={targetRef}>
      <View style={[styles.fill, { backgroundColor: theme.background }]}>
        <BlurTargetView ref={targetRef} style={[StyleSheet.absoluteFill, { backgroundColor: theme.background }]}>
          <Orb color={`${a}${alpha}`} size={orb} left={-orb * 0.45} top={-orb * 0.3} />
          <Orb color={`${b}${alpha}`} size={orb * 0.9} left={width - orb * 0.5} top={height * 0.28} />
          <Orb color={`${c}${alpha}`} size={orb} left={-orb * 0.3} top={height * 0.68} />
        </BlurTargetView>
        {children}
      </View>
    </BlurTargetContext.Provider>
  );
}

function Orb({ color, size, left, top }: { color: string; size: number; left: number; top: number }) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        left,
        top,
        experimental_backgroundImage: `radial-gradient(circle at center, ${color} 0%, transparent 70%)`,
      }}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
