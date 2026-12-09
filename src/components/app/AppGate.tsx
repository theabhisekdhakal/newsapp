import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { useAppNotice } from '@/features/appconfig/hooks';
import { useT } from '@/i18n';
import { spacing, useTheme } from '@/theme';

/** Replaces the whole app with an "Update required" screen when the installed version is
 * below the server's minimum. Renders the app unchanged in every other case — including
 * while the config loads, offline, or if the companion API is down. */
export function AppGate({ children }: { children: ReactNode }) {
  const notice = useAppNotice();
  if (notice.update !== 'required') return children;
  return <UpdateRequired url={notice.updateUrl} />;
}

function UpdateRequired({ url }: { url: string | null }) {
  const t = useT();
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.body}>
        <Ionicons name="arrow-up-circle-outline" size={64} color={colors.primary} />
        <AppText variant="heading" style={styles.center}>
          {t('updateRequiredTitle')}
        </AppText>
        <AppText tone="muted" style={styles.center}>
          {t('updateRequiredBody')}
        </AppText>
        {url ? (
          <Button title={t('updateNow')} onPress={() => Linking.openURL(url).catch(() => undefined)} style={styles.button} />
        ) : (
          <AppText variant="caption" tone="muted" style={styles.center}>
            {t('updateNoLink')}
          </AppText>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  center: { textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: spacing.md },
});
