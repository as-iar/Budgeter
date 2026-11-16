import type { ReactNode } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';

import { useTheme } from '@/theme/theme';

export function FieldLabel({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <Text style={{ color: theme.textMuted }} className="text-[13px] font-medium">
      {children}
    </Text>
  );
}

export interface GlassTextInputProps extends TextInputProps {
  label?: string;
}

export function GlassTextInput({ label, style, ...rest }: GlassTextInputProps) {
  const theme = useTheme();
  return (
    <View className="gap-2">
      {label && <FieldLabel>{label}</FieldLabel>}
      <TextInput
        placeholderTextColor={theme.textFaint}
        selectionColor={theme.accent}
        accessibilityLabel={label}
        style={[
          {
            color: theme.text,
            backgroundColor: theme.glass.fill,
            borderColor: theme.glass.border,
            borderWidth: 1,
            borderRadius: 16,
            paddingHorizontal: 16,
            paddingVertical: 12,
            fontSize: 16,
          },
          style,
        ]}
        {...rest}
      />
    </View>
  );
}
