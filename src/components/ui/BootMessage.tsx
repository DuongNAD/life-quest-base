import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, spacing } from '@/theme';

interface BootMessageProps {
  title: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}

export function BootMessage({ title, message, retryLabel, onRetry }: BootMessageProps) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.eyebrow}>LIFEQUEST</Text>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {onRetry ? (
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
          <Text style={styles.retryLabel}>{retryLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const serif = Platform.select({
  ios: 'Georgia',
  android: 'serif',
  default: 'Georgia',
});

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    maxWidth: 420,
  },
  eyebrow: {
    fontFamily: serif,
    color: colors.gold,
    letterSpacing: 2,
    fontSize: 12,
  },
  title: {
    fontFamily: serif,
    color: colors.ivory,
    fontSize: 28,
    lineHeight: 34,
  },
  message: {
    fontFamily: serif,
    color: colors.parchmentDim,
    fontSize: 16,
    lineHeight: 22,
  },
  retry: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.goldDeep,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    marginTop: spacing.sm,
  },
  retryLabel: {
    fontFamily: serif,
    color: colors.gold,
    letterSpacing: 1,
    fontSize: 13,
  },
});
