import { Stack, useRouter } from 'expo-router';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { useMarkNotificationRead, useNotifications } from '@/features/notifications/hooks';
import { useT } from '@/i18n';
import { relativeTime } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { useIsSignedIn } from '@/stores/session.store';
import { spacing, useTheme } from '@/theme';

export default function NotificationsScreen() {
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const { colors } = useTheme();
  const signedIn = useIsSignedIn(edition);
  const notifications = useNotifications();
  const markRead = useMarkNotificationRead();
  const items = notifications.data?.pages.flatMap((p) => p.results) ?? [];

  if (!signedIn) {
    return (
      <View style={styles.center}>
        <Stack.Screen options={{ title: t('notifications') }} />
        <EmptyState icon="notifications-outline" message={t('signInForNotifications')} />
        <Button title={t('signIn')} onPress={() => router.push('/(auth)/login')} />
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: t('notifications') }} />
      <FlatList
        data={items}
        keyExtractor={(n) => String(n.id)}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={notifications.isRefetching} onRefresh={() => void notifications.refetch()} />}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              if (!item.is_read) markRead.mutate(item.id);
            }}
            style={[styles.item, { borderColor: colors.border, backgroundColor: item.is_read ? undefined : colors.surface }]}>
            <View style={styles.titleRow}>
              {!item.is_read ? <View style={[styles.dot, { backgroundColor: colors.primary }]} /> : null}
              <AppText variant="label" style={styles.flex}>
                {item.title}
              </AppText>
            </View>
            <AppText tone="muted">{item.message}</AppText>
            <AppText variant="caption" tone="faint">
              {relativeTime(item.created_at, edition)}
            </AppText>
          </Pressable>
        )}
        ListEmptyComponent={
          notifications.isPending ? (
            <LoadingState />
          ) : notifications.isError ? (
            <ErrorState message={apiErrorMessage(notifications.error, edition)} onRetry={() => notifications.refetch()} />
          ) : (
            <EmptyState icon="notifications-outline" message={t('notificationsEmpty')} />
          )
        }
        onEndReached={() => {
          if (notifications.hasNextPage && !notifications.isFetchingNextPage) notifications.fetchNextPage();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, padding: spacing.xl, gap: spacing.md },
  list: { flexGrow: 1, paddingBottom: spacing.xxl },
  item: { gap: spacing.xs, padding: spacing.lg, borderBottomWidth: StyleSheet.hairlineWidth },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  flex: { flex: 1 },
});
