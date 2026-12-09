import { useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LocationSetup } from '@/components/locations/LocationSetup';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n';
import { usePreferencesStore } from '@/stores/preferences.store';
import { spacing, useTheme } from '@/theme';

export default function OnboardingLocationScreen() {
  const t = useT();
  const router = useRouter();
  const { colors } = useTheme();
  const completeOnboarding = usePreferencesStore((s) => s.completeOnboarding);

  const finish = () => {
    completeOnboarding();
    router.replace('/');
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <AppText variant="heading">{t('setLocationTitle')}</AppText>
          <AppText tone="muted">{t('setLocationHint')}</AppText>
        </View>
        <LocationSetup onDone={finish} />
        <Button title={t('skipForNow')} variant="ghost" onPress={finish} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.xl },
  header: { gap: spacing.sm, marginTop: spacing.lg },
});
