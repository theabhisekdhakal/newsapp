import { useNetInfo } from '@react-native-community/netinfo';
import { StyleSheet, View } from 'react-native';
import { useT } from '@/i18n';
import { spacing, useTheme } from '@/theme';
import { AppText } from './AppText';

/** Shown at the top of a screen while the device is offline. */
export function OfflineBanner() {
  const { isConnected } = useNetInfo();
  const { colors } = useTheme();
  const t = useT();
  if (isConnected !== false) return null;
  return (
    <View style={[styles.bar, { backgroundColor: colors.surfaceRaised, borderColor: colors.border }]}>
      <AppText variant="caption" tone="muted">
        {t('offlineBanner')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { paddingVertical: spacing.xs, alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
});
