import { StyleSheet, View, type DimensionValue } from 'react-native';
import { radius, spacing, useTheme } from '@/theme';

export function SkeletonBlock({ width = '100%', height }: { width?: DimensionValue; height: number }) {
  const { colors } = useTheme();
  return <View style={{ width, height, borderRadius: radius.sm, backgroundColor: colors.skeleton }} />;
}

/** Placeholder rows shaped like NewsCard, shown while a feed loads. */
export function FeedSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <View style={styles.wrap}>
      <SkeletonBlock height={200} />
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.row}>
          <View style={styles.text}>
            <SkeletonBlock height={16} />
            <SkeletonBlock height={16} width="70%" />
            <SkeletonBlock height={12} width="40%" />
          </View>
          <SkeletonBlock width={96} height={72} />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { padding: spacing.lg, gap: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.md },
  text: { flex: 1, gap: spacing.sm },
});
