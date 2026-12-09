import { Stack } from 'expo-router';
import { Pressable } from 'react-native';
import { FeedList } from '@/components/news/FeedList';
import { AppText } from '@/components/ui/AppText';
import { EmptyState, LoadingState } from '@/components/ui/States';
import { useClearHistory, useHistory } from '@/features/news/hooks';
import { useT } from '@/i18n';

export default function HistoryScreen() {
  const t = useT();
  const history = useHistory();
  const clear = useClearHistory();
  const hasItems = (history.data?.length ?? 0) > 0;
  return (
    <>
      <Stack.Screen
        options={{
          title: t('history'),
          headerRight: () =>
            hasItems ? (
              <Pressable accessibilityRole="button" onPress={() => clear.mutate()} hitSlop={10}>
                <AppText variant="label" tone="primary">
                  {t('clearHistory')}
                </AppText>
              </Pressable>
            ) : null,
        }}
      />
      {history.isPending ? (
        <LoadingState />
      ) : (
        <FeedList
          items={history.data ?? []}
          hero={false}
          empty={<EmptyState icon="time-outline" message={t('historyEmpty')} />}
          refreshing={false}
          onRefresh={() => void history.refetch()}
        />
      )}
    </>
  );
}
