import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { AdminOnly } from '@/components/admin/AdminOnly';
import { EDITION_LABEL, LEVEL_LABEL, ROLE_LABEL } from '@/components/newsroom/labels';
import { Chips } from '@/components/ui/Chips';
import { ListRow } from '@/components/ui/ListRow';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import type { RoleName } from '@/features/accounts/types';
import { useUsers } from '@/features/admin/hooks';
import { useT } from '@/i18n';
import { pick } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { spacing } from '@/theme';

type Filter = RoleName | 'all';
const FILTERS: Filter[] = ['all', 'reporter', 'reader', 'superadmin'];

export default function UsersScreen() {
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('reporter');
  const users = useUsers(filter === 'all' ? {} : { role: filter });
  const items = users.data?.pages.flatMap((p) => p.results) ?? [];

  return (
    <AdminOnly>
      <Stack.Screen options={{ title: t('users') }} />
      <FlatList
        data={items}
        keyExtractor={(u) => String(u.id)}
        ListHeaderComponent={
          <Chips
            options={FILTERS.map((f) => ({ value: f, label: f === 'all' ? t('statusAll') : t(ROLE_LABEL[f]) }))}
            value={filter}
            onChange={setFilter}
          />
        }
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={users.isRefetching} onRefresh={() => void users.refetch()} />}
        renderItem={({ item }) => {
          const parts = [
            item.role ? t(ROLE_LABEL[item.role.name]) : null,
            item.reporter_profile ? t(LEVEL_LABEL[item.reporter_profile.level]) : null,
            item.edition ? t(EDITION_LABEL[item.edition]) : null,
            item.is_active ? null : t('accountInactive'),
            item.email,
          ];
          return (
            <ListRow
              icon={item.is_active ? 'person-outline' : 'person-remove-outline'}
              title={pick(item.full_name, item.full_name_np, edition) || item.email}
              value={parts.filter(Boolean).join(' · ')}
              onPress={() => router.push({ pathname: '/admin/users/[id]', params: { id: String(item.id) } })}
            />
          );
        }}
        ListEmptyComponent={
          users.isPending ? (
            <LoadingState />
          ) : users.isError ? (
            <ErrorState message={apiErrorMessage(users.error, edition)} onRetry={() => users.refetch()} />
          ) : (
            <EmptyState icon="people-outline" message={t('usersEmpty')} />
          )
        }
        onEndReached={() => {
          if (users.hasNextPage && !users.isFetchingNextPage) users.fetchNextPage();
        }}
      />
    </AdminOnly>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, paddingBottom: spacing.xxl },
});
