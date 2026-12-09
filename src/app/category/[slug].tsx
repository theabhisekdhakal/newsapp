import { Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { FeedList } from '@/components/news/FeedList';
import { AppText } from '@/components/ui/AppText';
import { FeedSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { CATEGORY_PAGE_SIZE } from '@/config/constants';
import { useCategories, useFeed } from '@/features/news/hooks';
import type { Category, CategoryTree } from '@/features/news/types';
import { useT } from '@/i18n';
import { pick } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { radius, spacing, useTheme } from '@/theme';

/** Finds the slug among top-level categories and their children. */
function findCategory(tree: CategoryTree[], slug: string): { node: Category | CategoryTree; parent: CategoryTree | null } | null {
  for (const top of tree) {
    if (top.slug === slug) return { node: top, parent: null };
    const child = top.children.find((c) => c.slug === slug);
    if (child) return { node: child, parent: top };
  }
  return null;
}

export default function CategoryScreen() {
  const { slug = '' } = useLocalSearchParams<{ slug: string }>();
  const t = useT();
  const edition = useEdition();
  const { colors } = useTheme();
  const categories = useCategories();
  const found = useMemo(() => (categories.data ? findCategory(categories.data, slug) : null), [categories.data, slug]);
  // A parent category's feed includes its children (backend news/filters.py).
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const categoryId = selectedId ?? found?.node.id;
  const feed = useFeed({ category: categoryId }, CATEGORY_PAGE_SIZE, categoryId != null);
  const [refreshing, setRefreshing] = useState(false);

  const title = found ? pick(found.node.name, found.node.name_np, edition) : '';
  const children = found && 'children' in found.node ? found.node.children : [];

  if (categories.isPending || (found && feed.isPending)) {
    return (
      <>
        <Stack.Screen options={{ title }} />
        <FeedSkeleton />
      </>
    );
  }
  if (categories.isError) {
    return <ErrorState message={apiErrorMessage(categories.error, edition)} onRetry={() => categories.refetch()} />;
  }
  if (!found) return <EmptyState message={t('articleNotFound')} />;

  const items = feed.data?.pages.flatMap((p) => p.results) ?? [];

  const chip = (id: number | null, label: string) => {
    const active = selectedId === id;
    return (
      <Pressable
        key={id ?? 'all'}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        onPress={() => setSelectedId(id)}
        style={[styles.chip, { backgroundColor: active ? colors.primary : colors.surface }]}>
        <AppText variant="label" tone={active ? 'inverse' : 'muted'}>
          {label}
        </AppText>
      </Pressable>
    );
  };

  const header =
    children.length > 0 ? (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {chip(null, t('allSections'))}
        {children.map((c) => chip(c.id, pick(c.name, c.name_np, edition)))}
      </ScrollView>
    ) : null;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title }} />
      {feed.isError && items.length === 0 ? (
        <ErrorState message={apiErrorMessage(feed.error, edition)} onRetry={() => feed.refetch()} />
      ) : (
        <FeedList
          items={items}
          header={header}
          empty={<EmptyState message={t('feedEmpty')} />}
          refreshing={refreshing}
          onRefresh={async () => {
            setRefreshing(true);
            await feed.refetch();
            setRefreshing(false);
          }}
          onEndReached={() => {
            if (feed.hasNextPage && !feed.isFetchingNextPage && !feed.isFetchNextPageError) feed.fetchNextPage();
          }}
          loadingMore={feed.isFetchingNextPage}
          loadMoreFailed={feed.isFetchNextPageError}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  chips: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.sm },
  chip: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, borderRadius: radius.pill },
});
