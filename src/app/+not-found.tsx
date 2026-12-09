import { Link, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { useT } from '@/i18n';
import { spacing } from '@/theme';

export default function NotFoundScreen() {
  const t = useT();
  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: '' }} />
      <AppText tone="muted">{t('articleNotFound')}</AppText>
      <Link href="/">
        <AppText tone="primary">{t('tabHome')}</AppText>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
});
