import * as Haptics from 'expo-haptics';

import { useBudgetStore } from '@/store/useBudgetStore';

function enabled() {
  return useBudgetStore.getState().preferences.haptics;
}

export const haptic = {
  tap: () => enabled() && void Haptics.selectionAsync(),
  success: () => enabled() && void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  warning: () => enabled() && void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning),
};
