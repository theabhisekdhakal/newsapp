import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { apiErrorMessage, isNotFound } from '@/api/errors';
import { AdSlot } from '@/components/ads/AdSlot';
import { ArticleBody } from '@/components/news/ArticleBody';
import { authorName } from '@/components/news/byline';
import { ScopeBadge } from '@/components/news/ScopeBadge';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { OfflineBanner } from '@/components/ui/OfflineBanner';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { env } from '@/config/env';
import { recordRead, useArticle, useCachedSummary, useIsSaved, useToggleSaved } from '@/features/news/hooks';
import { useT } from '@/i18n';
import { articleWebUrl } from '@/lib/article';
import { compactNumber, formatDateTime, pick } from '@/lib/format';
import { useEdition, usePreferencesStore } from '@/stores/preferences.store';
import { radius, spacing, useTheme } from '@/theme';

function HeaderButton({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={10} style={styles.headerButton}>
      <Ionicons name={icon} size={22} color={colors.text} />
    </Pressable>
  );
}

export default function ArticleScreen() {
  const { slug = '' } = useLocalSearchParams<{ slug: string }>();
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const { colors } = useTheme();
  const textScale = usePreferencesStore((s) => s.textScale);
  const setTextScale = usePreferencesStore((s) => s.setTextScale);

  const article = useArticle(slug);
  const summary = useCachedSummary(slug);
  const saved = useIsSaved(slug);
  const toggleSaved = useToggleSaved();
  const data = article.data;

  useEffect(() => {
    if (data) recordRead(edition, data);
  }, [data, edition]);

  const share = () => {
    if (!data) return;
    const url = articleWebUrl(env.webBaseUrl, edition, data.slug);
    Share.share({ message: `${pick(data.title, data.title_np, edition)}\n${url}`, url }).catch(() => undefined);
  };

  const headerRight = () =>
    data ? (
      <View style={styles.headerActions}>
        <HeaderButton icon="text-outline" label={t('textSize')} onPress={() => setTextScale(textScale >= 1.3 ? 0.9 : textScale + 0.1)} />
        <HeaderButton
          icon={saved.data ? 'bookmark' : 'bookmark-outline'}
          label={saved.data ? t('saved') : t('save')}
          onPress={() => toggleSaved.mutate({ article: data, saved: Boolean(saved.data) })}
        />
        <HeaderButton icon="share-outline" label={t('share')} onPress={share} />
      </View>
    ) : null;

  if (!data) {
    // While loading, show the cached headline so the screen isn't blank.
    const placeholder = summary.data;
    return (
      <>
        <Stack.Screen options={{ headerRight }} />
        <OfflineBanner />
        {article.isError ? (
          isNotFound(article.error) ? (
            <EmptyState message={t('articleNotFound')} />
          ) : (
            <ErrorState message={apiErrorMessage(article.error, edition)} onRetry={() => article.refetch()} />
          )
        ) : placeholder ? (
          <View style={styles.content}>
            <AppText variant="title">{pick(placeholder.title, placeholder.title_np, edition)}</AppText>
            <LoadingState />
          </View>
        ) : (
          <LoadingState />
        )}
      </>
    );
  }

  const title = pick(data.title, data.title_np, edition);
  const subheading = pick(data.subheading, data.subheading_np, edition);
  const body = pick(data.body, data.body_np, edition);
  const category = pick(data.category.name, data.category.name_np, edition);
  const byline = authorName(data.author, edition);

  return (
    <>
      <Stack.Screen options={{ headerRight }} />
      <OfflineBanner />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.content}>
          <View style={styles.kicker}>
            <ScopeBadge scope={data.scope_level} />
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push({ pathname: '/category/[slug]', params: { slug: data.category.slug } })}>
              <AppText variant="label" tone="primary">
                {category}
              </AppText>
            </Pressable>
          </View>
          <AppText variant="title" scaled selectable>
            {title}
          </AppText>
          {subheading ? (
            <AppText variant="subheading" tone="muted" scaled>
              {subheading}
            </AppText>
          ) : null}

          <View style={styles.byline}>
            {data.author.avatar && !data.author.is_superadmin ? (
              <Image source={data.author.avatar} style={[styles.avatar, { backgroundColor: colors.skeleton }]} />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: colors.primary }]}>
                <Ionicons name="newspaper" size={16} color={colors.primaryText} />
              </View>
            )}
            <View style={styles.bylineText}>
              <AppText variant="label">{byline}</AppText>
              <AppText variant="caption" tone="muted">
                {formatDateTime(data.published_at, edition)} · {t('views', { n: compactNumber(data.views, edition) })}
              </AppText>
            </View>
          </View>
        </View>

        {data.cover_image ? (
          <Image source={data.cover_image} style={[styles.cover, { backgroundColor: colors.skeleton }]} contentFit="cover" transition={150} />
        ) : null}

        <View style={styles.content}>
          {body ? (
            <ArticleBody body={body} images={data.images} edition={edition} />
          ) : (
            <AppText tone="muted">{t('headlineOnly')}</AppText>
          )}
        </View>

        <AdSlot slot="article_inline" />

        {data.tags.length > 0 ? (
          <View style={[styles.content, styles.tags]}>
            {data.tags.map((tag) => (
              <View key={tag.id} style={[styles.tag, { backgroundColor: colors.surface }]}>
                <AppText variant="caption" tone="muted">
                  #{tag.name}
                </AppText>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.content}>
          <Button
            title={t('comments')}
            variant="secondary"
            onPress={() => router.push({ pathname: '/news/[slug]/comments', params: { slug: data.slug } })}
          />
        </View>

        <AdSlot slot="article_bottom" />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: spacing.xxl },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.md },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  byline: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  bylineText: { flex: 1 },
  avatar: { width: 36, height: 36, borderRadius: 18 },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  cover: { width: '100%', aspectRatio: 16 / 9, marginTop: spacing.lg },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tag: { paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill },
  headerActions: { flexDirection: 'row', gap: spacing.md },
  headerButton: { padding: 2 },
});
