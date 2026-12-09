import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { ListRow } from '@/components/ui/ListRow';
import { OfflineBanner } from '@/components/ui/OfflineBanner';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { useCategories } from '@/features/news/hooks';
import type { CategoryTree } from '@/features/news/types';
import { useT } from '@/i18n';
import { pick } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';

/** Header-menu sections first (by `menu_order`), then the rest alphabetically — as on the web. */
function ordered(tree: CategoryTree[]): CategoryTree[] {
  const menu = tree.filter((c) => c.show_in_menu).sort((a, b) => a.menu_order - b.menu_order);
  const rest = tree.filter((c) => !c.show_in_menu);
  return [...menu, ...rest];
}

export default function CategoriesScreen() {
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const categories = useCategories();

  if (categories.isPending) return <LoadingState />;
  if (categories.isError) {
    return <ErrorState message={apiErrorMessage(categories.error, edition)} onRetry={() => categories.refetch()} />;
  }
  if (categories.data.length === 0) return <EmptyState message={t('feedEmpty')} />;

  return (
    <ScrollView contentContainerStyle={styles.list}>
      <OfflineBanner />
      {ordered(categories.data).map((category) => (
        <ListRow
          key={category.id}
          icon="albums-outline"
          title={pick(category.name, category.name_np, edition)}
          value={category.children.map((c) => pick(c.name, c.name_np, edition)).join(' · ') || undefined}
          onPress={() => router.push({ pathname: '/category/[slug]', params: { slug: category.slug } })}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: 32 },
});
