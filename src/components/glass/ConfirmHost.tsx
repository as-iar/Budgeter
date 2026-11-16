import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { create } from 'zustand';

import { GlassButton } from '@/components/glass/GlassButton';
import { GlassSheet } from '@/components/glass/GlassSheet';
import { useTheme } from '@/theme/theme';
import { haptic } from '@/utils/haptics';

export interface ConfirmOptions {
  title: string;
  message?: string;
  /** Rendered between the message and the buttons, e.g. a preview of the item. */
  preview?: ReactNode;
  confirmLabel?: string;
  /** Omit for an informational notice with a single dismiss button. */
  cancelLabel?: string | null;
  destructive?: boolean;
}

interface ConfirmState {
  request: (ConfirmOptions & { resolve: (ok: boolean) => void }) | null;
}

const useConfirmStore = create<ConfirmState>(() => ({ request: null }));

/**
 * Promise-based replacement for Alert.alert that renders as a glass sheet.
 * Resolves true when confirmed, false when cancelled or dismissed.
 */
export function confirm(options: ConfirmOptions): Promise<boolean> {
  if (options.destructive) haptic.warning();
  return new Promise((resolve) => {
    useConfirmStore.getState().request?.resolve(false);
    useConfirmStore.setState({ request: { cancelLabel: 'Cancel', ...options, resolve } });
  });
}

/** Single-button notice, e.g. for validation errors. */
export function notify(title: string, message?: string) {
  return confirm({ title, message, confirmLabel: 'OK', cancelLabel: null });
}

/** Mount once at the app root, above all screens. */
export function ConfirmHost() {
  const theme = useTheme();
  const request = useConfirmStore((s) => s.request);

  const finish = (ok: boolean) => {
    request?.resolve(ok);
    useConfirmStore.setState({ request: null });
  };

  if (!request) return null;
  const { title, message, preview, confirmLabel = 'Confirm', cancelLabel, destructive } = request;

  return (
    <GlassSheet
      visible
      onClose={() => finish(false)}
      title={title}
      footer={
        <View className="gap-3">
          <GlassButton
            label={confirmLabel}
            icon={destructive ? 'trash-outline' : undefined}
            variant={destructive ? 'danger' : 'primary'}
            size="lg"
            onPress={() => finish(true)}
          />
          {cancelLabel && <GlassButton label={cancelLabel} size="lg" onPress={() => finish(false)} />}
        </View>
      }
    >
      {message ? (
        <Text style={{ color: theme.textMuted }} className="text-[15px] leading-6">
          {message}
        </Text>
      ) : null}
      {preview}
    </GlassSheet>
  );
}
