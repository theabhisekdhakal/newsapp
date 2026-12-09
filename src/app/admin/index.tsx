import { Stack, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { AdminOnly } from '@/components/admin/AdminOnly';
import { AppText } from '@/components/ui/AppText';
import { ListRow } from '@/components/ui/ListRow';
import { useT } from '@/i18n';
import { spacing } from '@/theme';

/** The superadmin's hub: the day-to-day decisions that fit a phone. */
export default function AdminScreen() {
  const t = useT();
  const router = useRouter();
  return (
    <AdminOnly>
      <Stack.Screen options={{ title: t('admin') }} />
      <ScrollView contentContainerStyle={styles.screen}>
        <AppText tone="muted" style={styles.hint}>
          {t('adminHint')}
        </AppText>
        <ListRow icon="checkmark-done-outline" title={t('reviewQueue')} onPress={() => router.push('/newsroom/review')} />
        <ListRow icon="newspaper-outline" title={t('allArticles')} onPress={() => router.push('/admin/articles')} />
        <ListRow icon="chatbubbles-outline" title={t('commentModeration')} onPress={() => router.push('/admin/comments')} />
        <ListRow icon="people-outline" title={t('users')} onPress={() => router.push('/admin/users')} />
        <ListRow icon="mail-outline" title={t('enquiries')} onPress={() => router.push('/admin/enquiries')} />
      </ScrollView>
    </AdminOnly>
  );
}

const styles = StyleSheet.create({
  screen: { paddingBottom: spacing.xxl },
  hint: { padding: spacing.lg },
});
