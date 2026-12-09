import { FlashList } from '@shopify/flash-list';
import { useMemo, type ReactElement } from 'react';
import { ActivityIndicator, RefreshControl, StyleSheet, View } from 'react-native';
import { AdSlot } from '@/components/ads/AdSlot';
import { AppText } from '@/components/ui/AppText';
import { FEED_AD_EVERY } from '@/config/constants';
import type { NewsListItem } from '@/features/news/types';
import { useT } from '@/i18n';
import { spacing, useTheme } from '@/theme';
import { NewsCard } from './NewsCard';

type Row = { type: 'hero'; item: NewsListItem } | { type: 'news'; item: NewsListItem } | { type: 'ad'; key: string; seed: number };

interface Props {
  items: NewsListItem[];
  header?: ReactElement | null;
  empty?: ReactElement | null;
  onEndReached?: () => void;
  loadingMore?: boolean;
  loadMoreFailed?: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  /** First story full width. */
  hero?: boolean;
  /** Insert `home_side` ads every FEED_AD_EVERY stories. */
  withAds?: boolean;
}

/** A recycled list of stories with optional hero, inline ads, pull-to-refresh and paging. */
export function FeedList({
  items,
  header,
  empty,
  onEndReached,
  loadingMore,
  loadMoreFailed,
  refreshing,
  onRefresh,
  hero = true,
  withAds = false,
}: Props) {
  const t = useT();
  const { colors } = useTheme();

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    items.forEach((item, i) => {
      out.push(i === 0 && hero ? { type: 'hero', item } : { type: 'news', item });
      if (withAds && (i + 1) % FEED_AD_EVERY === 0) out.push({ type: 'ad', key: `ad-${i}`, seed: i });
    });
    return out;
  }, [items, hero, withAds]);

  return (
    <FlashList
      data={rows}
      keyExtractor={(row) => (row.type === 'ad' ? row.key : `${row.type}-${row.item.id}`)}
      getItemType={(row) => row.type}
      renderItem={({ item: row }) =>
        row.type === 'ad' ? (
          <AdSlot slot="home_side" seed={row.seed} />
        ) : (
          <NewsCard item={row.item} layout={row.type === 'hero' ? 'hero' : 'row'} />
        )
      }
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      ListFooterComponent={
        <View style={styles.footer}>
          {loadingMore ? <ActivityIndicator color={colors.primary} /> : null}
          {loadMoreFailed ? (
            <AppText variant="caption" tone="muted">
              {t('loadMoreFailed')}
            </AppText>
          ) : null}
        </View>
      }
      onEndReached={onEndReached}
      onEndReachedThreshold={0.6}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} colors={[colors.primary]} />}
    />
  );
}

const styles = StyleSheet.create({
  footer: { paddingVertical: spacing.xl, alignItems: 'center' },
});
