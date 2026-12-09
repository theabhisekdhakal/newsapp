import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import type { NewsListItem } from '@/features/news/types';
import { pick, relativeTime } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { radius, spacing, useTheme } from '@/theme';
import { ScopeBadge } from './ScopeBadge';

interface Props {
  item: NewsListItem;
  /** `hero` = full-width image on top (first story); `row` = thumbnail on the right. */
  layout?: 'hero' | 'row';
}

function NewsCardImpl({ item, layout = 'row' }: Props) {
  const edition = useEdition();
  const router = useRouter();
  const { colors } = useTheme();
  const title = pick(item.title, item.title_np, edition);
  const subheading = pick(item.subheading, item.subheading_np, edition);
  const category = pick(item.category.name, item.category.name_np, edition);
  const open = () => router.push({ pathname: '/news/[slug]', params: { slug: item.slug } });

  const meta = (
    <View style={styles.meta}>
      <ScopeBadge scope={item.scope_level} />
      <AppText variant="caption" tone="muted" numberOfLines={1} style={styles.metaText}>
        {category} · {relativeTime(item.published_at, edition)}
      </AppText>
    </View>
  );

  if (layout === 'hero') {
    return (
      <Pressable accessibilityRole="link" onPress={open} style={({ pressed }) => [styles.hero, { opacity: pressed ? 0.85 : 1 }]}>
        {item.cover_image ? (
          <Image
            source={item.cover_image}
            style={[styles.heroImage, { backgroundColor: colors.skeleton }]}
            contentFit="cover"
            transition={150}
            recyclingKey={String(item.id)}
          />
        ) : null}
        <AppText variant="heading">{title}</AppText>
        {subheading ? (
          <AppText tone="muted" numberOfLines={3}>
            {subheading}
          </AppText>
        ) : null}
        {meta}
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="link"
      onPress={open}
      style={({ pressed }) => [styles.row, { borderColor: colors.border, opacity: pressed ? 0.85 : 1 }]}>
      <View style={styles.rowText}>
        <AppText variant="subheading" numberOfLines={3}>
          {title}
        </AppText>
        {meta}
      </View>
      {item.cover_image ? (
        <Image
          source={item.cover_image}
          style={[styles.thumb, { backgroundColor: colors.skeleton }]}
          contentFit="cover"
          transition={150}
          recyclingKey={String(item.id)}
        />
      ) : null}
    </Pressable>
  );
}

export const NewsCard = memo(NewsCardImpl);

const styles = StyleSheet.create({
  hero: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm },
  heroImage: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md },
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, gap: spacing.sm },
  thumb: { width: 104, height: 78, borderRadius: radius.sm },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  metaText: { flexShrink: 1 },
});
