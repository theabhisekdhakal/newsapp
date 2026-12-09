import { Stack } from 'expo-router';
import { FeedList } from '@/components/news/FeedList';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { useSavedList } from '@/features/news/hooks';
import { useT } from '@/i18n';

/** Saved stories, read from the local database — works with no connection. */
export default function SavedScreen() {
  const t = useT();
  const saved = useSavedList();
  return (
    <>
      <Stack.Screen options={{ title: t('savedArticles') }} />
      {saved.isPending ? (
        <LoadingState />
      ) : (
        <FeedList
          items={saved.data ?? []}
          hero={false}
          empty={<EmptyState icon="bookmark-outline" message={t('savedEmpty')} />}
          refreshing={false}
          onRefresh={() => void saved.refetch()}
        />
      )}
    </>
  );
}
