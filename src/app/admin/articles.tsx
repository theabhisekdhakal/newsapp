import { Stack, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { AdminOnly } from '@/components/admin/AdminOnly';
import { ArticleRow } from '@/components/newsroom/ArticleRow';
import { STATUS_LABEL } from '@/components/newsroom/labels';
import { Chips } from '@/components/ui/Chips';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { useAllArticles } from '@/features/admin/hooks';
import type { NewsListItem, NewsStatus } from '@/features/news/types';
import { useT } from '@/i18n';
import { useEdition } from '@/stores/preferences.store';
import { spacing } from '@/theme';

type Filter = NewsStatus | 'all';
const FILTERS: Filter[] = ['all', 'pending_review', 'published', 'draft', 'rejected', 'archived'];

/** Every article in both editions; tap to edit, publish, archive or delete. */
export default function AllArticlesScreen() {
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('pending_review');
  const articles = useAllArticles(filter === 'all' ? null : filter);
  const items = articles.data?.pages.flatMap((p) => p.results) ?? [];

  const open = useCallback(
    (item: NewsListItem) => router.push({ pathname: '/newsroom/[slug]/edit', params: { slug: item.slug, edition: item.edition } }),
    [router],
  );

  return (
    <AdminOnly>
      <Stack.Screen options={{ title: t('allArticles') }} />
      <FlatList
        data={items}
        keyExtractor={(a) => `${a.edition}-${a.id}`}
        ListHeaderComponent={
          <Chips
            options={FILTERS.map((f) => ({ value: f, label: f === 'all' ? t('statusAll') : t(STATUS_LABEL[f]) }))}
            value={filter}
            onChange={setFilter}
          />
        }
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={articles.isRefetching} onRefresh={() => void articles.refetch()} />}
        renderItem={({ item }) => <ArticleRow item={item} edition={edition} onPress={open} showAuthor showEdition />}
        ListEmptyComponent={
          articles.isPending ? (
            <LoadingState />
          ) : articles.isError ? (
            <ErrorState message={apiErrorMessage(articles.error, edition)} onRetry={() => articles.refetch()} />
          ) : (
            <EmptyState message={t('allArticlesEmpty')} />
          )
        }
        onEndReached={() => {
          if (articles.hasNextPage && !articles.isFetchingNextPage) articles.fetchNextPage();
        }}
      />
    </AdminOnly>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, paddingBottom: spacing.xxl },
});
