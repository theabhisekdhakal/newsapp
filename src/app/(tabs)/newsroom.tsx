import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { ArticleRow } from '@/components/newsroom/ArticleRow';
import { STATUS_LABEL } from '@/components/newsroom/labels';
import { Button } from '@/components/ui/Button';
import { Chips } from '@/components/ui/Chips';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { useCapabilities } from '@/features/accounts/hooks';
import type { NewsListItem, NewsStatus } from '@/features/news/types';
import { useMyArticles, useReviewQueue } from '@/features/newsroom/hooks';
import { useT } from '@/i18n';
import { useEdition } from '@/stores/preferences.store';
import { spacing } from '@/theme';

type Filter = NewsStatus | 'all';
const FILTERS: Filter[] = ['all', 'draft', 'pending_review', 'published', 'rejected'];

/** Reporter home: write, breaking headline, review queue, and their own articles by status. */
export default function NewsroomScreen() {
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const caps = useCapabilities();
  const [filter, setFilter] = useState<Filter>('all');
  const mine = useMyArticles(filter === 'all' ? null : filter);
  const queue = useReviewQueue(caps.canReview);

  const items = mine.data?.pages.flatMap((p) => p.results) ?? [];
  const queueCount = queue.data?.pages[0]?.count ?? 0;

  const open = useCallback(
    (item: NewsListItem) => router.push({ pathname: '/newsroom/[slug]/edit', params: { slug: item.slug, edition: item.edition } }),
    [router],
  );

  if (!caps.canWrite) return <EmptyState icon="lock-closed-outline" message={t('error')} />;

  const header = (
    <View style={styles.header}>
      <View style={styles.actions}>
        <Button title={t('write')} onPress={() => router.push('/newsroom/new')} style={styles.flex} />
        <Button title={t('breakingHeadline')} variant="secondary" onPress={() => router.push('/newsroom/breaking')} style={styles.flex} />
      </View>
      {caps.canReview ? (
        <Button
          title={queueCount > 0 ? t('reviewQueueCount', { n: queueCount }) : t('reviewQueue')}
          variant="secondary"
          onPress={() => router.push('/newsroom/review')}
          style={styles.inset}
        />
      ) : null}
      {caps.isSuperadmin ? <Button title={t('admin')} variant="secondary" onPress={() => router.push('/admin')} style={styles.inset} /> : null}
      <Chips
        options={FILTERS.map((f) => ({ value: f, label: f === 'all' ? t('statusAll') : t(STATUS_LABEL[f]) }))}
        value={filter}
        onChange={setFilter}
      />
    </View>
  );

  return (
    <FlatList
      data={items}
      keyExtractor={(a) => `${a.edition}-${a.id}`}
      ListHeaderComponent={header}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={mine.isRefetching} onRefresh={() => void mine.refetch()} />}
      renderItem={({ item }) => <ArticleRow item={item} edition={edition} onPress={open} showEdition={caps.isSuperadmin} />}
      ListEmptyComponent={
        mine.isPending ? (
          <LoadingState />
        ) : mine.isError ? (
          <ErrorState message={apiErrorMessage(mine.error, edition)} onRetry={() => mine.refetch()} />
        ) : (
          <EmptyState icon="document-text-outline" message={t('myArticlesEmpty')} />
        )
      }
      onEndReached={() => {
        if (mine.hasNextPage && !mine.isFetchingNextPage) mine.fetchNextPage();
      }}
    />
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, paddingBottom: spacing.xxl },
  header: { paddingTop: spacing.lg, gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.lg },
  flex: { flex: 1 },
  inset: { marginHorizontal: spacing.lg },
});
