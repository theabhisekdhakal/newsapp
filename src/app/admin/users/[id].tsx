import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { AdminOnly } from '@/components/admin/AdminOnly';
import { EDITION_LABEL, LEVEL_LABEL, ROLE_LABEL } from '@/components/newsroom/labels';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { SelectSheet } from '@/components/ui/SelectSheet';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { useMe } from '@/features/accounts/hooks';
import type { ReporterLevel, RoleName } from '@/features/accounts/types';
import { useAdminUser, useUpdateUser } from '@/features/admin/hooks';
import type { AdminUserUpdate } from '@/features/admin/types';
import { useT } from '@/i18n';
import { formatDateTime, pick } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { radius, spacing, useTheme } from '@/theme';

const ROLES: RoleName[] = ['reader', 'reporter', 'superadmin'];
const LEVELS: ReporterLevel[] = ['ward', 'district', 'national', 'international'];

/** Change an account's role, reporter level or active state (AdminUserUpdateSerializer). */
export default function AdminUserScreen() {
  const { id: rawId = '' } = useLocalSearchParams<{ id: string }>();
  const id = Number(rawId) || 0;
  const t = useT();
  const edition = useEdition();
  const { colors } = useTheme();
  const me = useMe();
  const user = useAdminUser(id);
  const update = useUpdateUser(id);
  const [notice, setNotice] = useState<string | null>(null);

  const save = (payload: AdminUserUpdate) => {
    setNotice(null);
    update.mutate(payload, {
      onSuccess: () => setNotice(t('changesSaved')),
      onError: (e) => setNotice(apiErrorMessage(e, edition)),
    });
  };

  const body = () => {
    if (user.isPending) return <LoadingState />;
    if (user.isError) return <ErrorState message={apiErrorMessage(user.error, edition)} onRetry={() => user.refetch()} />;
    const u = user.data;
    // The server refuses changing your own role or deactivating yourself; don't offer it.
    const isSelf = me.data?.id === u.id;
    const role = u.role?.name ?? 'reader';

    return (
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <AppText variant="subheading">{pick(u.full_name, u.full_name_np, edition) || u.email}</AppText>
          <AppText tone="muted">{u.email}</AppText>
          {u.phone ? <AppText tone="muted">{u.phone}</AppText> : null}
          <AppText variant="caption" tone="faint">
            {[u.edition ? t(EDITION_LABEL[u.edition]) : null, t('joined', { date: formatDateTime(u.date_joined, edition) })]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
          <AppText variant="label" tone={u.is_active ? 'default' : 'primary'}>
            {u.is_active ? t('accountActive') : t('accountInactive')}
          </AppText>
        </View>

        {!isSelf ? (
          <SelectSheet<RoleName>
            label={t('role')}
            placeholder={t('select')}
            options={ROLES.map((r) => ({ value: r, label: t(ROLE_LABEL[r]) }))}
            value={role}
            onChange={(next) => next !== role && save({ role: next })}
          />
        ) : null}
        {role === 'reporter' ? (
          <SelectSheet<ReporterLevel>
            label={t('reporterLevel')}
            placeholder={t('select')}
            options={LEVELS.map((l) => ({ value: l, label: t(LEVEL_LABEL[l]) }))}
            value={u.reporter_profile?.level ?? 'ward'}
            onChange={(level) => save({ reporter_level: level })}
          />
        ) : null}
        {!isSelf ? (
          <Button
            title={u.is_active ? t('deactivate') : t('activate')}
            variant="secondary"
            loading={update.isPending}
            onPress={() => save({ is_active: !u.is_active })}
          />
        ) : null}
        {notice ? <AppText tone="muted">{notice}</AppText> : null}
      </ScrollView>
    );
  };

  return (
    <AdminOnly>
      <Stack.Screen options={{ title: t('users') }} />
      {body()}
    </AdminOnly>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  card: { padding: spacing.lg, borderRadius: radius.lg, gap: spacing.xs },
});
