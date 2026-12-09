import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { spacing, useTheme } from '@/theme';
import { AppText } from './AppText';
import { Button } from './Button';

/** The four states every data-backed section implements (docs/SCREENS.md §4). */

export function LoadingState() {
  const { colors } = useTheme();
  return (
    <View style={styles.center}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

export function EmptyState({ message, icon = 'newspaper-outline' }: { message: string; icon?: keyof typeof Ionicons.glyphMap }) {
  const { colors } = useTheme();
  return (
    <View style={styles.center}>
      <Ionicons name={icon} size={40} color={colors.textFaint} />
      <AppText tone="muted" style={styles.message}>
        {message}
      </AppText>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const t = useT();
  const { colors } = useTheme();
  return (
    <View style={styles.center}>
      <Ionicons name="cloud-offline-outline" size={40} color={colors.textFaint} />
      <AppText tone="muted" style={styles.message}>
        {message}
      </AppText>
      {onRetry ? <Button title={t('retry')} variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md, minHeight: 200 },
  message: { textAlign: 'center' },
});
