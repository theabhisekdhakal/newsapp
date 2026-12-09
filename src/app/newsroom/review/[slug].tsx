import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { ArticleBody } from '@/components/news/ArticleBody';
import { authorName } from '@/components/news/byline';
import { EDITION_LABEL, SCOPE_LABEL } from '@/components/newsroom/labels';
import { StatusBadge } from '@/components/newsroom/StatusBadge';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { TextField } from '@/components/ui/TextField';
import { useNewsroomArticle, useReviewArticle } from '@/features/newsroom/hooks';
import { useT } from '@/i18n';
import { isEdition } from '@/lib/edition';
import { formatDateTime, pick } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { radius, spacing, useTheme } from '@/theme';

/** Read a submission (or a breaking headline's pending details) and approve or reject it. */
export default function ReviewArticleScreen() {
  const params = useLocalSearchParams<{ slug: string; edition?: string }>();
  const slug = params.slug ?? '';
  const t = useT();
  const edition = useEdition();
  const articleEdition = isEdition(params.edition) ? params.edition : edition;
  const router = useRouter();
  const { colors } = useTheme();
  const article = useNewsroomArticle(slug, articleEdition);
  const review = useReviewArticle(slug, articleEdition);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const decide = (decision: 'approved' | 'rejected') => {
    setError(null);
    review.mutate(
      { decision, note: note.trim() },
      { onSuccess: () => router.back(), onError: (e) => setError(apiErrorMessage(e, edition)) },
    );
  };

  if (article.isPending) return <LoadingState />;
  if (article.isError) return <ErrorState message={apiErrorMessage(article.error, edition)} onRetry={() => article.refetch()} />;

  const a = article.data;
  const ne = a.edition === 'ne';
  const pendingDetails = a.details_status === 'pending_review';
  // For a live breaking headline, the part under review is the details, not the live body.
  const body = pendingDetails
    ? (ne ? a.details_body_np || a.details_body : a.details_body) ?? ''
    : pick(a.body, a.body_np, a.edition);
  const meta = [
    authorName(a.author, edition),
    pick(a.category.name, a.category.name_np, a.edition),
    t(SCOPE_LABEL[a.scope_level]),
    t(EDITION_LABEL[a.edition]),
    formatDateTime(a.updated_at, edition),
  ];

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: t('reviewQueue') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <StatusBadge status={a.status} details={a.details_status} />
        <AppText variant="heading">{pick(a.title, a.title_np, a.edition)}</AppText>
        {pick(a.subheading, a.subheading_np, a.edition) ? (
          <AppText variant="subheading" tone="muted">
            {pick(a.subheading, a.subheading_np, a.edition)}
          </AppText>
        ) : null}
        <AppText variant="caption" tone="muted">
          {meta.filter(Boolean).join(' · ')}
        </AppText>
        {a.cover_image ? (
          <Image source={a.cover_image} style={[styles.cover, { backgroundColor: colors.skeleton }]} contentFit="cover" />
        ) : null}
        {pendingDetails ? (
          <AppText variant="label" tone="primary">
            {t('pendingDetails')}
          </AppText>
        ) : null}
        <ArticleBody body={body} images={a.images} edition={a.edition} />

        <View style={[styles.decision, { borderColor: colors.border }]}>
          <TextField value={note} onChangeText={setNote} placeholder={t('reviewNotePlaceholder')} multiline />
          {error ? <AppText tone="primary">{error}</AppText> : null}
          <View style={styles.buttons}>
            <Button title={t('reject')} variant="secondary" onPress={() => decide('rejected')} loading={review.isPending} style={styles.flex} />
            <Button title={t('approve')} onPress={() => decide('approved')} loading={review.isPending} style={styles.flex} />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  cover: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md },
  decision: { gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.lg, marginTop: spacing.lg },
  buttons: { flexDirection: 'row', gap: spacing.sm },
});
