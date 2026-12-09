import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { SelectSheet, type SelectOption } from '@/components/ui/SelectSheet';
import { TextField } from '@/components/ui/TextField';
import { useCapabilities } from '@/features/accounts/hooks';
import { useCategories } from '@/features/news/hooks';
import type { NewsDetail, NewsStatus, ScopeLevel } from '@/features/news/types';
import { EMPTY_DRAFT, missingFields, toRequestBody, toWritePayload, type ArticleDraft } from '@/features/newsroom/payload';
import type { NewsWritePayload } from '@/features/newsroom/types';
import { useT, type StringKey } from '@/i18n';
import type { Edition } from '@/lib/edition';
import { pick } from '@/lib/format';
import { spacing, useTheme } from '@/theme';
import { CoverField } from './CoverField';
import { LOCATION_SCOPES, SCOPE_LABEL, SCOPES } from './labels';
import { WardField } from './WardField';

/** What a button asks the server to do. `keep` sends no status (a live breaking headline's details). */
export type SaveIntent = 'draft' | 'submit' | 'publish' | 'keep';

const INTENT_STATUS: Record<SaveIntent, NewsStatus | undefined> = {
  draft: 'draft',
  submit: 'pending_review',
  publish: 'published',
  keep: undefined,
};

function draftFrom(article: NewsDetail | undefined): ArticleDraft {
  if (!article) return EMPTY_DRAFT;
  const ne = article.edition === 'ne';
  // Breaking details still in review are what the reporter last wrote.
  const body = article.details_status ? (ne ? article.details_body_np || article.details_body : article.details_body) : '';
  return {
    title: ne ? article.title_np || article.title : article.title,
    subheading: ne ? article.subheading_np || article.subheading : article.subheading,
    body: body || (ne ? article.body_np || article.body : article.body),
    categoryId: article.category.id,
    scope: article.scope_level,
    wardId: article.ward,
    isBanner: article.is_banner,
    cover: null,
  };
}

interface Props {
  /** Undefined when composing a new article. */
  article?: NewsDetail;
  /** The edition the article is (or will be) in. */
  articleEdition: Edition;
  onSubmit: (body: NewsWritePayload | FormData, intent: SaveIntent) => void;
  submitting: boolean;
  /** Server error or success line. */
  notice: string | null;
  /** Extra actions under the form (archive, delete). */
  footer?: React.ReactNode;
}

export function ArticleEditor({ article, articleEdition, onSubmit, submitting, notice, footer }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const caps = useCapabilities();
  const categories = useCategories(articleEdition);
  const [draft, setDraft] = useState<ArticleDraft>(() => draftFrom(article));
  const [missing, setMissing] = useState<string[]>([]);
  const update = (patch: Partial<ArticleDraft>) => setDraft((d) => ({ ...d, ...patch }));

  // A live breaking headline: its new text goes to review as "details" (reporters), or
  // replaces the body and leaves the bar (superadmin). Never touch its status.
  const liveBreaking = Boolean(article?.is_breaking && article.status === 'published');

  const categoryOptions = useMemo<SelectOption<number>[]>(
    () =>
      (categories.data ?? []).flatMap((c) => [
        { value: c.id, label: pick(c.name, c.name_np, articleEdition) },
        ...c.children.map((child) => ({ value: child.id, label: pick(child.name, child.name_np, articleEdition), nested: true })),
      ]),
    [categories.data, articleEdition],
  );

  const intents: { intent: SaveIntent; title: StringKey; variant: 'primary' | 'secondary' }[] = liveBreaking
    ? [{ intent: 'keep', title: caps.isSuperadmin ? 'publish' : 'submitForReview', variant: 'primary' }]
    : [
        ...(!article || ['draft', 'rejected', 'pending_review'].includes(article.status)
          ? [{ intent: 'draft' as const, title: 'saveDraft' as const, variant: 'secondary' as const }]
          : []),
        caps.isSuperadmin
          ? { intent: 'publish' as const, title: 'publish' as const, variant: 'primary' as const }
          : { intent: 'submit' as const, title: 'submitForReview' as const, variant: 'primary' as const },
      ];

  const save = (intent: SaveIntent) => {
    const gaps = missingFields(draft, { needsBody: true });
    setMissing(gaps);
    if (gaps.length > 0) return;
    const payload = toWritePayload(draft, articleEdition, {
      status: INTENT_STATUS[intent],
      // A superadmin has no edition of their own; the server needs it on create.
      includeEdition: !article,
    });
    onSubmit(toRequestBody(payload, draft.cover), intent);
  };

  const err = (field: 'title' | 'category' | 'body', key: StringKey) => (missing.includes(field) ? t(key) : null);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {article?.review_note && (article.status === 'rejected' || article.details_status === 'rejected') ? (
          <View style={[styles.note, { borderColor: colors.primary }]}>
            <AppText variant="label" tone="primary">
              {t('reviewNote')}
            </AppText>
            <AppText>{article.review_note}</AppText>
          </View>
        ) : null}
        {liveBreaking ? <AppText tone="muted">{t('breakingDetailsHint')}</AppText> : null}

        <TextField label={t('headline')} value={draft.title} onChangeText={(title) => update({ title })} maxLength={255} multiline />
        {err('title', 'missingTitle') ? <FieldError text={t('missingTitle')} /> : null}
        <TextField
          label={t('subheadingOptional')}
          value={draft.subheading}
          onChangeText={(subheading) => update({ subheading })}
          maxLength={300}
          multiline
        />
        <SelectSheet
          label={t('category')}
          placeholder={t('chooseCategory')}
          options={categoryOptions}
          value={draft.categoryId}
          onChange={(categoryId) => update({ categoryId })}
          error={err('category', 'missingCategory')}
        />
        <TextField
          label={t('story')}
          value={draft.body}
          onChangeText={(body) => update({ body })}
          multiline
          textAlignVertical="top"
          style={styles.body}
        />
        {err('body', 'missingBody') ? <FieldError text={t('missingBody')} /> : null}

        <SelectSheet<ScopeLevel>
          label={t('reach')}
          placeholder={t('select')}
          options={SCOPES.map((s) => ({ value: s, label: t(SCOPE_LABEL[s]) }))}
          value={draft.scope}
          onChange={(scope) => update({ scope })}
        />
        <WardField wardId={draft.wardId} onChange={(wardId) => update({ wardId })} required={LOCATION_SCOPES.includes(draft.scope)} />

        {!liveBreaking ? (
          <>
            <CoverField existingUrl={article?.cover_image ?? null} picked={draft.cover} onPick={(cover) => update({ cover })} />
            <View style={styles.switchRow}>
              <AppText style={styles.flex}>{t('bannerStory')}</AppText>
              <Switch value={draft.isBanner} onValueChange={(isBanner) => update({ isBanner })} />
            </View>
          </>
        ) : null}

        {notice ? <AppText tone="muted">{notice}</AppText> : null}
        <View style={styles.actions}>
          {intents.map(({ intent, title, variant }) => (
            <Button key={intent} title={t(title)} variant={variant} loading={submitting} onPress={() => save(intent)} style={styles.flex} />
          ))}
        </View>
        {footer}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function FieldError({ text }: { text: string }) {
  return (
    <AppText variant="caption" tone="primary">
      {text}
    </AppText>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  body: { minHeight: 220, paddingTop: spacing.sm },
  note: { borderLeftWidth: 3, paddingLeft: spacing.md, gap: spacing.xs },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
});
