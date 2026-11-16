import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { GlassButton } from '@/components/glass/GlassButton';
import { useTheme } from '@/theme/theme';

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  right?: ReactNode;
}

export function ScreenHeader({ title, subtitle, right }: ScreenHeaderProps) {
  const theme = useTheme();
  return (
    <View className="flex-row items-center gap-3">
      <GlassButton icon="chevron-back" accessibilityLabel="Back" onPress={() => router.back()} />
      <View className="flex-1">
        <Text accessibilityRole="header" style={{ color: theme.text }} className="text-2xl font-extrabold">
          {title}
        </Text>
        {subtitle && (
          <Text style={{ color: theme.textMuted }} className="text-sm">
            {subtitle}
          </Text>
        )}
      </View>
      {right}
    </View>
  );
}
