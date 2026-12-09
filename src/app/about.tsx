import { Image } from 'expo-image';
import { Stack } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { AppText } from '@/components/ui/AppText';
import { ListRow } from '@/components/ui/ListRow';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { useCompanyDetails } from '@/features/feedback/hooks';
import { useT } from '@/i18n';
import { pick } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { spacing, useTheme } from '@/theme';

export default function AboutScreen() {
  const t = useT();
  const edition = useEdition();
  const { dark } = useTheme();
  const details = useCompanyDetails();

  if (details.isPending) return <LoadingState />;
  if (details.isError) return <ErrorState message={apiErrorMessage(details.error, edition)} onRetry={() => details.refetch()} />;

  const d = details.data;
  const logo = (dark && d.logo_dark) || d.logo;
  const address = [pick(d.address, d.address_np, edition), pick(d.location, d.location_np, edition)].filter(Boolean).join(', ');
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: t('about') }} />
      {logo ? <Image source={logo} style={styles.logo} contentFit="contain" /> : null}
      <AppText variant="heading" style={styles.center}>
        {pick(d.name, d.name_np, edition) || t('appName')}
      </AppText>
      {pick(d.tagline, d.tagline_np, edition) ? (
        <AppText tone="muted" style={styles.center}>
          {pick(d.tagline, d.tagline_np, edition)}
        </AppText>
      ) : null}
      {address ? <ListRow icon="location-outline" title={t('address')} value={address} /> : null}
      {d.phone ? <ListRow icon="call-outline" title={t('phoneLabel')} value={d.phone} /> : null}
      {d.email ? <ListRow icon="mail-outline" title={t('email')} value={d.email} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingVertical: spacing.xl, gap: spacing.sm },
  logo: { height: 64, marginHorizontal: spacing.xl },
  center: { textAlign: 'center', paddingHorizontal: spacing.lg },
});
