import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { ArticleEditor, type SaveIntent } from '@/components/newsroom/ArticleEditor';
import { Button } from '@/components/ui/Button';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { useCapabilities } from '@/features/accounts/hooks';
import type { NewsStatus } from '@/features/news/types';
import { useDeleteArticle, useNewsroomArticle, useUpdateArticle } from '@/features/newsroom/hooks';
import type { NewsWritePayload } from '@/features/newsroom/types';
import { useT } from '@/i18n';
import { isEdition } from '@/lib/edition';
import { useEdition } from '@/stores/preferences.store';
import { spacing } from '@/theme';

export default function EditArticleScreen() {
  const params = useLocalSearchParams<{ slug: string; edition?: string; notice?: string }>();
  const slug = params.slug ?? '';
  const t = useT();
  const sessionEdition = useEdition();
  const articleEdition = isEdition(params.edition) ? params.edition : sessionEdition;
  const router = useRouter();
  const caps = useCapabilities();
  const article = useNewsroomArticle(slug, articleEdition);
  const update = useUpdateArticle(slug, articleEdition);
  const remove = useDeleteArticle(slug, articleEdition);
  const [notice, setNotice] = useState<string | null>(params.notice ?? null);

  const done = (intent: SaveIntent) =>
    intent === 'draft' ? t('draftSaved') : intent === 'publish' ? t('publishedNotice') : t('sentForReview');

  const submit = (body: NewsWritePayload | FormData, intent: SaveIntent) => {
    setNotice(null);
    update.mutate(body, {
      onSuccess: () => setNotice(done(intent)),
      onError: (error) => setNotice(apiErrorMessage(error, sessionEdition)),
    });
  };

  const setStatus = (status: NewsStatus) => {
    setNotice(null);
    update.mutate(
      { status },
      {
        onSuccess: () => setNotice(t('changesSaved')),
        onError: (error) => setNotice(apiErrorMessage(error, sessionEdition)),
      },
    );
  };

  const confirmDelete = () =>
    Alert.alert(t('delete'), t('deleteArticleConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: () =>
          remove.mutate(undefined, {
            onSuccess: () => router.back(),
            onError: (error) => setNotice(apiErrorMessage(error, sessionEdition)),
          }),
      },
    ]);

  if (article.isPending) return <LoadingState />;
  if (article.isError) return <ErrorState message={apiErrorMessage(article.error, sessionEdition)} onRetry={() => article.refetch()} />;

  const data = article.data;
  const footer = (
    <View style={styles.footer}>
      {caps.isSuperadmin && data.status === 'published' ? (
        <Button title={t('archive')} variant="secondary" onPress={() => setStatus('archived')} loading={update.isPending} />
      ) : null}
      {caps.isSuperadmin && data.status === 'archived' ? (
        <Button title={t('publish')} variant="secondary" onPress={() => setStatus('published')} loading={update.isPending} />
      ) : null}
      <Button title={t('delete')} variant="ghost" onPress={confirmDelete} loading={remove.isPending} />
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: t('editArticle') }} />
      <ArticleEditor
        // Re-seed the form when the server's copy changes identity (e.g. after a save).
        key={`${data.id}-${data.updated_at}`}
        article={data}
        articleEdition={articleEdition}
        onSubmit={submit}
        submitting={update.isPending}
        notice={notice}
        footer={footer}
      />
    </>
  );
}

const styles = StyleSheet.create({
  footer: { gap: spacing.sm, marginTop: spacing.lg },
});
