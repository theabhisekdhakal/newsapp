import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { authorName } from '@/components/news/byline';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { useComments, usePostComment } from '@/features/news/hooks';
import { useT } from '@/i18n';
import { relativeTime } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { useIsSignedIn } from '@/stores/session.store';
import { spacing, useTheme } from '@/theme';

export default function CommentsScreen() {
  const { slug = '' } = useLocalSearchParams<{ slug: string }>();
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const { colors } = useTheme();
  const signedIn = useIsSignedIn(edition);
  const comments = useComments(slug);
  const post = usePostComment(slug);
  const [body, setBody] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const items = comments.data?.pages.flatMap((p) => p.results) ?? [];

  const submit = () => {
    const text = body.trim();
    if (!text) return;
    setNotice(null);
    post.mutate(text, {
      onSuccess: () => {
        setBody('');
        setNotice(t('commentPending'));
      },
      onError: (error) => setNotice(apiErrorMessage(error, edition)),
    });
  };

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: t('comments') }} />
      {comments.isPending ? (
        <LoadingState />
      ) : comments.isError ? (
        <ErrorState message={apiErrorMessage(comments.error, edition)} onRetry={() => comments.refetch()} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(c) => String(c.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<EmptyState icon="chatbubbles-outline" message={t('noComments')} />}
          onEndReached={() => {
            if (comments.hasNextPage && !comments.isFetchingNextPage) comments.fetchNextPage();
          }}
          renderItem={({ item }) => (
            <View style={[styles.comment, { borderColor: colors.border }]}>
              <AppText variant="label">{authorName(item.user, edition)}</AppText>
              <AppText>{item.body}</AppText>
              <AppText variant="caption" tone="faint">
                {relativeTime(item.created_at, edition)}
              </AppText>
            </View>
          )}
        />
      )}

      <View style={[styles.composer, { borderColor: colors.border, backgroundColor: colors.background }]}>
        {notice ? (
          <AppText variant="caption" tone="muted">
            {notice}
          </AppText>
        ) : null}
        {signedIn ? (
          <View style={styles.row}>
            <View style={styles.input}>
              <TextField value={body} onChangeText={setBody} placeholder={t('writeComment')} multiline maxLength={2000} />
            </View>
            <Button title={t('post')} onPress={submit} loading={post.isPending} disabled={!body.trim()} />
          </View>
        ) : (
          <Button title={t('signInToComment')} variant="secondary" onPress={() => router.push('/(auth)/login')} />
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  list: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  comment: { gap: spacing.xs, paddingBottom: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  composer: { padding: spacing.md, gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-end' },
  input: { flex: 1 },
});
