import { createContext, useContext, type RefObject } from 'react';
import type { View } from 'react-native';

/**
 * On Android, expo-blur samples pixels from a `BlurTargetView`. The liquid
 * background registers itself here so every glass surface can blur it.
 */
export const BlurTargetContext = createContext<RefObject<View | null> | null>(null);

export function useBlurTarget() {
  return useContext(BlurTargetContext);
}
