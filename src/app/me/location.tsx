import { Stack, useRouter } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { LocationSetup } from '@/components/locations/LocationSetup';
import { AppText } from '@/components/ui/AppText';
import { useT } from '@/i18n';
import { spacing } from '@/theme';

export default function ChangeLocationScreen() {
  const t = useT();
  const router = useRouter();
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: t('myLocation') }} />
      <AppText tone="muted">{t('setLocationHint')}</AppText>
      <LocationSetup onDone={() => router.back()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.xl },
});
