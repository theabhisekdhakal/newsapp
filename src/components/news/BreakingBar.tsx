import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import type { NewsListItem } from '@/features/news/types';
import { useT } from '@/i18n';
import { pick } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { radius, spacing, useTheme } from '@/theme';

/** The edition's breaking headlines (≤ 3), stacked. Hidden when there are none. */
export function BreakingBar({ items }: { items: NewsListItem[] }) {
  const edition = useEdition();
  const router = useRouter();
  const t = useT();
  const { colors } = useTheme();
  if (items.length === 0) return null;
  return (
    <View style={[styles.wrap, { borderColor: colors.breaking }]}>
      <View style={[styles.label, { backgroundColor: colors.breaking }]}>
        <AppText variant="caption" tone="inverse" style={styles.labelText}>
          {t('breaking').toUpperCase()}
        </AppText>
      </View>
      {items.map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="link"
          onPress={() => router.push({ pathname: '/news/[slug]', params: { slug: item.slug } })}
          style={({ pressed }) => [styles.item, { opacity: pressed ? 0.7 : 1 }]}>
          <AppText variant="label" numberOfLines={2}>
            {pick(item.title, item.title_np, edition)}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginHorizontal: spacing.lg, marginTop: spacing.md, borderWidth: 1, borderRadius: radius.md, overflow: 'hidden' },
  label: { paddingHorizontal: spacing.md, paddingVertical: 4 },
  labelText: { fontWeight: '700', letterSpacing: 0.5 },
  item: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
});
