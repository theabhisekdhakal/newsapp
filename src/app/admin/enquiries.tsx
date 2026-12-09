import { Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { AdminOnly } from '@/components/admin/AdminOnly';
import { EDITION_LABEL } from '@/components/newsroom/labels';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Chips } from '@/components/ui/Chips';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { useDeleteEnquiry, useEnquiries, useSetEnquiryRead } from '@/features/admin/hooks';
import { useT } from '@/i18n';
import { relativeTime } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { spacing, useTheme } from '@/theme';

type Filter = 'unread' | 'all';

/** "Contact us" messages from readers. Replies go by email, outside the app. */
export default function EnquiriesScreen() {
  const t = useT();
  const edition = useEdition();
  const { colors } = useTheme();
  const [filter, setFilter] = useState<Filter>('unread');
  const enquiries = useEnquiries(filter === 'unread' ? false : null);
  const setRead = useSetEnquiryRead();
  const remove = useDeleteEnquiry();
  const [error, setError] = useState<string | null>(null);
  const items = enquiries.data?.pages.flatMap((p) => p.results) ?? [];
  const onError = (e: unknown) => setError(apiErrorMessage(e, edition));

  const confirmDelete = (id: number) =>
    Alert.alert(t('delete'), t('deleteEnquiryConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      { text: t('delete'), style: 'destructive', onPress: () => remove.mutate(id, { onError }) },
    ]);

  return (
    <AdminOnly>
      <Stack.Screen options={{ title: t('enquiries') }} />
      <FlatList
        data={items}
        keyExtractor={(e) => String(e.id)}
        ListHeaderComponent={
          <View>
            <Chips
              options={[
                { value: 'unread', label: t('unread') },
                { value: 'all', label: t('statusAll') },
              ]}
              value={filter}
              onChange={setFilter}
            />
            {error ? (
              <AppText tone="primary" style={styles.error}>
                {error}
              </AppText>
            ) : null}
          </View>
        }
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={enquiries.isRefetching} onRefresh={() => void enquiries.refetch()} />}
        renderItem={({ item }) => (
          <View style={[styles.item, { borderColor: colors.border }]}>
            <AppText variant="label">{item.subject}</AppText>
            <AppText variant="caption" tone="muted">
              {[item.name, item.email, item.phone, item.edition ? t(EDITION_LABEL[item.edition]) : null, relativeTime(item.created_at, edition)]
                .filter(Boolean)
                .join(' · ')}
            </AppText>
            <AppText selectable>{item.message}</AppText>
            <View style={styles.buttons}>
              <Button
                title={item.is_read ? t('markUnread') : t('markRead')}
                variant="secondary"
                onPress={() => setRead.mutate({ id: item.id, isRead: !item.is_read }, { onError })}
                style={styles.flex}
              />
              <Button title={t('delete')} variant="ghost" onPress={() => confirmDelete(item.id)} />
            </View>
          </View>
        )}
        ListEmptyComponent={
          enquiries.isPending ? (
            <LoadingState />
          ) : enquiries.isError ? (
            <ErrorState message={apiErrorMessage(enquiries.error, edition)} onRetry={() => enquiries.refetch()} />
          ) : (
            <EmptyState icon="mail-open-outline" message={t('enquiriesEmpty')} />
          )
        }
        onEndReached={() => {
          if (enquiries.hasNextPage && !enquiries.isFetchingNextPage) enquiries.fetchNextPage();
        }}
      />
    </AdminOnly>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, paddingBottom: spacing.xxl },
  item: { gap: spacing.xs, padding: spacing.lg, borderBottomWidth: StyleSheet.hairlineWidth },
  buttons: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  flex: { flex: 1 },
  error: { paddingHorizontal: spacing.lg },
});
