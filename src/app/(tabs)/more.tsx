import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { ListRow } from '@/components/ui/ListRow';
import { LEVEL_LABEL, ROLE_LABEL } from '@/components/newsroom/labels';
import { useCapabilities, useLogout, useMe } from '@/features/accounts/hooks';
import { useT } from '@/i18n';
import { localDigits, pick } from '@/lib/format';
import { useEdition, usePreferencesStore } from '@/stores/preferences.store';
import { useIsSignedIn } from '@/stores/session.store';
import { radius, spacing, useTheme } from '@/theme';

function AccountCard() {
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const { colors } = useTheme();
  const signedIn = useIsSignedIn(edition);
  const me = useMe();

  if (!signedIn) {
    return (
      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <AppText variant="subheading">{t('guest')}</AppText>
        <AppText tone="muted">{t('guestHint')}</AppText>
        <View style={styles.buttons}>
          <Button title={t('signIn')} onPress={() => router.push('/(auth)/login')} style={styles.flex} />
          <Button title={t('register')} variant="secondary" onPress={() => router.push('/(auth)/register')} style={styles.flex} />
        </View>
      </View>
    );
  }

  const user = me.data;
  const role = user?.role?.name;
  const level = user?.reporter_profile?.level;
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <AppText variant="subheading">{user ? pick(user.full_name, user.full_name_np, edition) || user.email : t('loading')}</AppText>
      {user ? <AppText tone="muted">{user.email}</AppText> : null}
      {role && role !== 'reader' ? (
        <AppText variant="label" tone="primary">
          {[t(ROLE_LABEL[role]), role === 'reporter' && level ? t(LEVEL_LABEL[level]) : null].filter(Boolean).join(' · ')}
        </AppText>
      ) : null}
    </View>
  );
}

export default function MoreScreen() {
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const ward = usePreferencesStore((s) => s.ward);
  const signedIn = useIsSignedIn(edition);
  const logout = useLogout();
  const caps = useCapabilities();

  const wardLabel = ward
    ? `${t('wardN', { n: ward.wardNumber })}, ${pick(ward.municipality.name, ward.municipality.name_np, edition)}, ${pick(ward.district.name, ward.district.name_np, edition)}`
    : t('notSet');

  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <AccountCard />
      {caps.canWrite ? (
        <View style={styles.group}>
          {caps.canReview ? (
            <ListRow icon="checkmark-done-outline" title={t('reviewQueue')} onPress={() => router.push('/newsroom/review')} />
          ) : null}
          {caps.isSuperadmin ? <ListRow icon="shield-checkmark-outline" title={t('admin')} onPress={() => router.push('/admin')} /> : null}
        </View>
      ) : null}
      <View style={styles.group}>
        <ListRow icon="location-outline" title={t('myLocation')} value={wardLabel} onPress={() => router.push('/me/location')} />
        {signedIn ? (
          <ListRow icon="notifications-outline" title={t('notifications')} onPress={() => router.push('/me/notifications')} />
        ) : null}
        <ListRow icon="bookmark-outline" title={t('savedArticles')} onPress={() => router.push('/me/saved')} />
        <ListRow icon="time-outline" title={t('history')} onPress={() => router.push('/me/history')} />
        <ListRow icon="moon-outline" title={t('rashifal')} onPress={() => router.push('/rashifal')} />
      </View>
      <View style={styles.group}>
        <ListRow icon="people-outline" title={t('ourTeam')} onPress={() => router.push('/team')} />
        <ListRow icon="information-circle-outline" title={t('about')} onPress={() => router.push('/about')} />
        <ListRow icon="mail-outline" title={t('contactUs')} onPress={() => router.push('/contact')} />
        <ListRow icon="chatbox-ellipses-outline" title={t('sendFeedback')} onPress={() => router.push('/feedback')} />
        <ListRow icon="settings-outline" title={t('settings')} onPress={() => router.push('/settings')} />
        {signedIn ? (
          <ListRow icon="log-out-outline" title={t('signOut')} destructive onPress={() => logout.mutate()} />
        ) : null}
      </View>
      <AppText variant="caption" tone="faint" style={styles.version}>
        {t('version', { v: localDigits(Constants.expoConfig?.version ?? '0.0.0', edition) })}
      </AppText>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { paddingBottom: spacing.xxl },
  card: { margin: spacing.lg, padding: spacing.lg, borderRadius: radius.lg, gap: spacing.sm },
  buttons: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  flex: { flex: 1 },
  group: { marginTop: spacing.sm },
  version: { textAlign: 'center', marginTop: spacing.xl },
});
