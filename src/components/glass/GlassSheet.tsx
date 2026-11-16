import { useEffect, type ReactNode } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useKeyboardHandler } from 'react-native-keyboard-controller';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  SlideOutDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassButton } from '@/components/glass/GlassButton';
import { GlassCard } from '@/components/glass/GlassCard';
import { useTheme } from '@/theme/theme';

export interface GlassSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Pinned below the scrollable body, e.g. a primary action button. */
  footer?: ReactNode;
  /**
   * Set when the sheet auto-focuses an input: the entrance then rides the
   * keyboard's own animation so sheet and keyboard rise as one.
   */
  expectsKeyboard?: boolean;
}

/** Timed entrance for sheets without a keyboard. */
const ENTER_EASING = Easing.bezier(0.2, 0, 0, 1);
const ENTER_MS = 380;
/** If an expected keyboard hasn't started by then (e.g. hardware keyboard), slide in anyway. */
const KEYBOARD_FALLBACK_MS = 450;

/**
 * Bottom sheet rendered in the same window as the liquid background (unlike
 * RN's <Modal>) so the glass can blur it on Android. Handles the system back
 * gesture, edge-to-edge insets and the keyboard.
 *
 * Motion: sheets that focus an input stay hidden just below the screen until
 * the keyboard starts, then rise with it frame by frame on the IME's own
 * curve, landing on top of the keyboard as one movement. Other sheets slide
 * up on a timed curve. The keyboard offset is a transform; layout changes
 * only once, when a taller keyboard is announced and the sheet is still
 * hidden, so nothing visibly reflows mid-motion.
 */
export function GlassSheet({ visible, onClose, title, children, footer, expectsKeyboard }: GlassSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();

  /** Room reserved below the sheet: the tallest keyboard seen while it's up; 0 once it closes. */
  const reserved = useSharedValue(0);
  /** Current on-screen keyboard height, frame by frame. */
  const keyboardNow = useSharedValue(0);
  /** 0 → 1 timed entrance progress. */
  const enter = useSharedValue(0);
  /** True while the entrance is being driven by the keyboard animation. */
  const keyboardDriven = useSharedValue(!!expectsKeyboard);
  /** Height at first layout; the entrance distance. */
  const sheetHeight = useSharedValue(0);

  useKeyboardHandler(
    {
      onStart: (e) => {
        'worklet';
        if (e.height > reserved.value) reserved.value = e.height;
      },
      onMove: (e) => {
        'worklet';
        keyboardNow.value = e.height;
      },
      onInteractive: (e) => {
        'worklet';
        keyboardNow.value = e.height;
      },
      onEnd: (e) => {
        'worklet';
        keyboardNow.value = e.height;
        if (keyboardDriven.value && e.height > 0) {
          // Entrance complete; later keyboard moves only shift the sheet.
          keyboardDriven.value = false;
          enter.value = 1;
        } else if (e.height === 0) {
          // Keyboard fully closed: give the room back so the sheet regrows and
          // content below the fold (e.g. the submit button) is visible again.
          reserved.value = 0;
        }
      },
    },
    [],
  );

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  const startTimedEntrance = () => {
    keyboardDriven.value = false;
    enter.value = withTiming(1, { duration: ENTER_MS, easing: ENTER_EASING });
  };

  const onSheetLayout = (e: LayoutChangeEvent) => {
    if (sheetHeight.value !== 0) return;
    sheetHeight.value = e.nativeEvent.layout.height;
    if (!expectsKeyboard) startTimedEntrance();
  };

  useEffect(() => {
    if (!visible || !expectsKeyboard) return;
    const t = setTimeout(() => {
      if (reserved.value === 0) startTimedEntrance();
    }, KEYBOARD_FALLBACK_MS);
    return () => clearTimeout(t);
    // Shared values are stable refs; run once per open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, expectsKeyboard]);

  const anchorStyle = useAnimatedStyle(() => ({ paddingBottom: reserved.value }));

  const sheetMotion = useAnimatedStyle(() => {
    // Hidden until measured so it never flashes at its resting position.
    const height = sheetHeight.value;
    const progress = keyboardDriven.value
      ? reserved.value > 0
        ? keyboardNow.value / reserved.value
        : 0
      : enter.value;
    const entranceOffset = (1 - progress) * (height + 24);
    // Laid out above `reserved`; push down by whatever the keyboard hasn't covered yet.
    const keyboardGap = reserved.value - keyboardNow.value;
    return {
      opacity: height === 0 ? 0 : 1,
      transform: [{ translateY: entranceOffset + keyboardGap }],
    };
  });

  // The nav-bar inset only matters while the keyboard isn't covering it.
  const footerInset = useAnimatedStyle(() => {
    const covered = reserved.value > 0 ? keyboardNow.value / reserved.value : 0;
    return { paddingBottom: 16 + insets.bottom * (1 - covered) };
  });

  if (!visible) return null;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(180)} style={StyleSheet.absoluteFill}>
        <Pressable
          accessibilityLabel="Close"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.scrim }]}
        />
      </Animated.View>
      <Animated.View style={[styles.anchor, { paddingTop: insets.top + 12 }, anchorStyle]} pointerEvents="box-none">
        <Animated.View
          exiting={SlideOutDown.duration(220).easing(Easing.in(Easing.cubic))}
          style={styles.sheetWrap}
          onLayout={onSheetLayout}
        >
          <Animated.View style={[styles.sheet, sheetMotion]}>
            <GlassCard radius={32} padding={0} intensity={90} style={styles.sheet} contentStyle={styles.sheet}>
              <View className="items-center pt-3">
                <View style={{ backgroundColor: theme.textFaint }} className="h-1 w-10 rounded-full" />
              </View>
              <View className="flex-row items-center justify-between px-5 pb-2 pt-3">
                <Text accessibilityRole="header" style={{ color: theme.text }} className="text-xl font-semibold">
                  {title}
                </Text>
                <GlassButton icon="close" size="sm" onPress={onClose} accessibilityLabel="Close" />
              </View>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12, gap: 18 }}
                style={styles.body}
              >
                {children}
              </ScrollView>
              <Animated.View style={[{ paddingHorizontal: 20, paddingTop: footer ? 8 : 0 }, footerInset]}>
                {footer}
              </Animated.View>
            </GlassCard>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: { flex: 1, justifyContent: 'flex-end' },
  // Shrinks to fit between the status bar and the keyboard; the body scrolls.
  sheetWrap: { flexShrink: 1, paddingHorizontal: 6, paddingBottom: 6 },
  sheet: { flexShrink: 1 },
  body: { flexGrow: 0, flexShrink: 1 },
});
