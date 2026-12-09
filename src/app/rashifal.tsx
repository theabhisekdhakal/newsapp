import { Stack } from 'expo-router';
import { useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { AppText } from '@/components/ui/AppText';
import { Segmented } from '@/components/ui/Segmented';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { useRashifal } from '@/features/calendar/hooks';
import { RASHIFAL_SIGNS, type RashifalPeriod } from '@/features/calendar/types';
import { useT } from '@/i18n';
import { pick } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { radius, spacing, useTheme } from '@/theme';

export default function RashifalScreen() {
  const t = useT();
  const edition = useEdition();
  const { colors } = useTheme();
  const [period, setPeriod] = useState<RashifalPeriod>('daily');
  const readings = useRashifal(period);
  const bySign = new Map((readings.data ?? []).map((r) => [r.sign, r]));
  const signs = RASHIFAL_SIGNS.filter((s) => bySign.has(s.sign));

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: t('rashifal') }} />
      <View style={styles.tabs}>
        <Segmented
          options={[
            { value: 'daily', label: t('periodDaily') },
            { value: 'weekly', label: t('periodWeekly') },
            { value: 'monthly', label: t('periodMonthly') },
          ]}
          value={period}
          onChange={setPeriod}
        />
      </View>
      {readings.isPending ? (
        <LoadingState />
      ) : readings.isError ? (
        <ErrorState message={apiErrorMessage(readings.error, edition)} onRetry={() => readings.refetch()} />
      ) : (
        <FlatList
          data={signs}
          keyExtractor={(s) => s.sign}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<EmptyState icon="moon-outline" message={t('rashifalEmpty')} />}
          renderItem={({ item }) => {
            const reading = bySign.get(item.sign);
            return (
              <View style={[styles.card, { backgroundColor: colors.surface }]}>
                <AppText variant="subheading">{pick(item.name, item.name_np, edition)}</AppText>
                {/* English text can be blank (it comes from a live API); fall back to Nepali. */}
                <AppText>{reading ? pick(reading.prediction_en, reading.prediction_np, edition) || reading.prediction_np : ''}</AppText>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  tabs: { padding: spacing.lg, paddingBottom: spacing.sm },
  list: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  card: { padding: spacing.lg, borderRadius: radius.lg, gap: spacing.xs },
});
