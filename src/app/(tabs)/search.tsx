import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { FeedList } from '@/components/news/FeedList';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { SEARCH_PAGE_SIZE } from '@/config/constants';
import { useFeed } from '@/features/news/hooks';
import { useDebounce } from '@/hooks/useDebounce';
import { useT } from '@/i18n';
import { useEdition } from '@/stores/preferences.store';
import { spacing } from '@/theme';

export default function SearchScreen() {
  const t = useT();
  const edition = useEdition();
  const [query, setQuery] = useState('');
  const search = useDebounce(query.trim(), 400);
  const ready = search.length >= 2;
  const feed = useFeed({ search }, SEARCH_PAGE_SIZE);
  const items = ready ? (feed.data?.pages.flatMap((p) => p.results) ?? []) : [];

  let body;
  if (!ready) body = <EmptyState icon="search-outline" message={t('searchHint')} />;
  else if (feed.isPending) body = <LoadingState />;
  else if (feed.isError && items.length === 0)
    body = <ErrorState message={apiErrorMessage(feed.error, edition)} onRetry={() => feed.refetch()} />;
  else
    body = (
      <FeedList
        items={items}
        hero={false}
        empty={<EmptyState icon="search-outline" message={t('noResults')} />}
        refreshing={false}
        onRefresh={() => void feed.refetch()}
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage && !feed.isFetchNextPageError) feed.fetchNextPage();
        }}
        loadingMore={feed.isFetchingNextPage}
        loadMoreFailed={feed.isFetchNextPageError}
      />
    );

  return (
    <View style={styles.screen}>
      <View style={styles.field}>
        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder={t('searchPlaceholder')}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
      </View>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  field: { padding: spacing.lg, paddingBottom: spacing.sm },
});
