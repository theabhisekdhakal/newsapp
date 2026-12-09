import { Image } from 'expo-image';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { authorName } from '@/components/news/byline';
import { AppText } from '@/components/ui/AppText';
import type { NewsListItem } from '@/features/news/types';
import { useT } from '@/i18n';
import type { Edition } from '@/lib/edition';
import { pick, relativeTime } from '@/lib/format';
import { radius, spacing, useTheme } from '@/theme';
import { EDITION_LABEL } from './labels';
import { StatusBadge } from './StatusBadge';

interface Props {
  item: NewsListItem;
  edition: Edition;
  onPress: (item: NewsListItem) => void;
  /** Reviewers and the superadmin see whose story it is. */
  showAuthor?: boolean;
  /** The superadmin's lists mix both editions. */
  showEdition?: boolean;
}

function ArticleRowImpl({ item, edition, onPress, showAuthor = false, showEdition = false }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const title = pick(item.title, item.title_np, item.edition);
  const when = item.published_at ?? null;
  const meta = [
    showAuthor ? authorName(item.author, edition) : null,
    pick(item.category.name, item.category.name_np, item.edition),
    showEdition ? t(EDITION_LABEL[item.edition]) : null,
    when ? relativeTime(when, edition) : null,
  ].filter(Boolean);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress(item)}
      style={({ pressed }) => [styles.row, { borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
      <View style={styles.text}>
        <StatusBadge status={item.status} details={item.details_status} />
        <AppText variant="label" numberOfLines={3}>
          {title}
        </AppText>
        <AppText variant="caption" tone="muted" numberOfLines={1}>
          {meta.join(' · ')}
        </AppText>
      </View>
      {item.cover_image ? (
        <Image source={item.cover_image} style={[styles.thumb, { backgroundColor: colors.skeleton }]} contentFit="cover" />
      ) : null}
    </Pressable>
  );
}

export const ArticleRow = memo(ArticleRowImpl);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, gap: spacing.xs },
  thumb: { width: 84, height: 60, borderRadius: radius.sm },
});
