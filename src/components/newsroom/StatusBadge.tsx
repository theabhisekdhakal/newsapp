import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import type { DetailsStatus, NewsStatus } from '@/features/news/types';
import { useT, type StringKey } from '@/i18n';
import { radius, spacing, useTheme } from '@/theme';
import { STATUS_LABEL } from './labels';

/** An article's workflow state; a live breaking headline's details state wins when set. */
export function StatusBadge({ status, details }: { status: NewsStatus; details?: DetailsStatus }) {
  const t = useT();
  const { colors } = useTheme();
  let key: StringKey = STATUS_LABEL[status];
  if (details === 'pending_review') key = 'detailsPending';
  else if (details === 'rejected') key = 'detailsRejected';

  const tint =
    details === 'rejected' || status === 'rejected'
      ? colors.primary
      : status === 'published' && !details
        ? colors.success
        : colors.textMuted;

  return (
    <View style={[styles.badge, { borderColor: tint }]}>
      <AppText variant="caption" style={{ color: tint }}>
        {t(key)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
  },
});
