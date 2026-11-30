import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useLayoutMode } from '@/layout/useLayoutMode';
import { spacing } from '@/theme';

interface ResponsiveColumnsProps {
  main: ReactNode;
  aside?: ReactNode;
}

export function ResponsiveColumns({ main, aside }: ResponsiveColumnsProps) {
  const { mode } = useLayoutMode();
  if (!aside || mode !== 'desktop') {
    return (
      <View style={styles.stack}>
        {main}
        {aside}
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <View style={styles.main}>{main}</View>
      <View style={styles.aside}>{aside}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {
    gap: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xl,
  },
  main: {
    flex: 1.4,
    gap: spacing.lg,
    minWidth: 0,
  },
  aside: {
    flex: 1,
    gap: spacing.lg,
    minWidth: 0,
  },
});
