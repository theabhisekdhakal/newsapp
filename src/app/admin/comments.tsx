import { Stack } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { AdminOnly } from '@/components/admin/AdminOnly';
import { authorName } from '@/components/news/byline';
import { COMMENT_STATUS_LABEL } from '@/components/newsroom/labels';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Chips } from '@/components/ui/Chips';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { useModerateComment, useModerationComments } from '@/features/admin/hooks';
import type { CommentStatus } from '@/features/news/types';
import { useT } from '@/i18n';
import { relativeTime } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { spacing, useTheme } from '@/theme';

const FILTERS: CommentStatus[] = ['pending', 'approved', 'rejected'];

/** Readers' comments wait here as `pending` until the superadmin approves or rejects them. */
export default function CommentModerationScreen() {
  const t = useT();
  const edition = useEdition();
  const { colors } = useTheme();
  const [filter, setFilter] = useState<CommentStatus>('pending');
  const comments = useModerationComments(filter);
  const moderate = useModerateComment();
  const [error, setError] = useState<string | null>(null);
  const items = comments.data?.pages.flatMap((p) => p.results) ?? [];

  const decide = (id: number, status: CommentStatus) => {
    setError(null);
    moderate.mutate({ id, status }, { onError: (e) => setError(apiErrorMessage(e, edition)) });
  };

  return (
    <AdminOnly>
      <Stack.Screen options={{ title: t('commentModeration') }} />
      <FlatList
        data={items}
        keyExtractor={(c) => String(c.id)}
        ListHeaderComponent={
          <View>
            <Chips options={FILTERS.map((f) => ({ value: f, label: t(COMMENT_STATUS_LABEL[f]) }))} value={filter} onChange={setFilter} />
            {error ? (
              <AppText tone="primary" style={styles.error}>
                {error}
              </AppText>
            ) : null}
          </View>
        }
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={comments.isRefetching} onRefresh={() => void comments.refetch()} />}
        renderItem={({ item }) => (
          <View style={[styles.comment, { borderColor: colors.border }]}>
            <AppText variant="label">{authorName(item.user, edition)}</AppText>
            <AppText>{item.body}</AppText>
            <AppText variant="caption" tone="faint">
              {relativeTime(item.created_at, edition)}
            </AppText>
            <View style={styles.buttons}>
              {item.status !== 'rejected' ? (
                <Button title={t('reject')} variant="secondary" onPress={() => decide(item.id, 'rejected')} style={styles.flex} />
              ) : null}
              {item.status !== 'approved' ? (
                <Button title={t('approve')} onPress={() => decide(item.id, 'approved')} style={styles.flex} />
              ) : null}
            </View>
          </View>
        )}
        ListEmptyComponent={
          comments.isPending ? (
            <LoadingState />
          ) : comments.isError ? (
            <ErrorState message={apiErrorMessage(comments.error, edition)} onRetry={() => comments.refetch()} />
          ) : (
            <EmptyState icon="chatbubbles-outline" message={t('commentsEmptyAdmin')} />
          )
        }
        onEndReached={() => {
          if (comments.hasNextPage && !comments.isFetchingNextPage) comments.fetchNextPage();
        }}
      />
    </AdminOnly>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, paddingBottom: spacing.xxl },
  comment: { gap: spacing.xs, padding: spacing.lg, borderBottomWidth: StyleSheet.hairlineWidth },
  buttons: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  flex: { flex: 1 },
  error: { paddingHorizontal: spacing.lg },
});
