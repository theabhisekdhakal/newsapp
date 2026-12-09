import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { AdSlot } from '@/components/ads/AdSlot';
import { AppNoticeBanner } from '@/components/app/AppNoticeBanner';
import { BannerCarousel } from '@/components/news/BannerCarousel';
import { BreakingBar } from '@/components/news/BreakingBar';
import { FeedList } from '@/components/news/FeedList';
import { AppText } from '@/components/ui/AppText';
import { OfflineBanner } from '@/components/ui/OfflineBanner';
import { FeedSkeleton } from '@/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { apiErrorMessage } from '@/api/errors';
import { useReaderPlace } from '@/features/locations/hooks';
import { useBanner, useBreaking, useFeed } from '@/features/news/hooks';
import { useT } from '@/i18n';
import { pick, temperatureLabel, weatherLabel } from '@/lib/format';
import { useEdition, usePreferencesStore } from '@/stores/preferences.store';
import { radius, spacing, useTheme } from '@/theme';

/** The reader's ward as a tappable chip — "Ward 5 · Kathmandu" — or a prompt to set one. */
function LocationChip() {
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const { colors } = useTheme();
  const ward = usePreferencesStore((s) => s.ward);
  const label = ward
    ? `${t('wardN', { n: ward.wardNumber })} · ${pick(ward.municipality.name, ward.municipality.name_np, edition)}`
    : t('setYourLocation');
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/me/location')}
      style={[styles.chip, { backgroundColor: colors.surface }]}>
      <Ionicons name="location" size={16} color={colors.primary} />
      <AppText variant="label" numberOfLines={1} style={styles.chipText}>
        {label}
      </AppText>
      <Ionicons name="chevron-down" size={14} color={colors.textFaint} />
    </Pressable>
  );
}

/**
 * Web-parity live place + weather chip (`HeaderLocation` + `Clock` weather):
 * shows the reader's IP-guessed place straight away, upgrading to GPS when tapped or granted.
 */
function ReaderPlaceChip() {
  const t = useT();
  const edition = useEdition();
  const { colors } = useTheme();
  const { place, permission, requestPreciseLocation } = useReaderPlace();

  const placeLabel = place ? pick(place.nameEn, place.name, edition) : t('myLocation');
  const weatherText = place?.weather
    ? ` · ${temperatureLabel(place.weather.temperatureC, edition)} ${weatherLabel(place.weather.weatherCode, edition)}`
    : '';

  const onPress = async () => {
    const ok = await requestPreciseLocation();
    if (!ok && permission === 'denied') {
      Alert.alert(t('myLocation'), t('locationBlockedHint'));
    }
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={place?.source === 'gps' ? placeLabel : t('usePreciseLocation')}
      onPress={onPress}
      style={[styles.chip, { backgroundColor: colors.surface }]}>
      <Ionicons
        name={place?.source === 'gps' ? 'navigate' : 'navigate-outline'}
        size={15}
        color={colors.primary}
      />
      <AppText variant="label" numberOfLines={1} style={styles.chipText}>
        {placeLabel}
        {weatherText}
      </AppText>
    </Pressable>
  );
}

export default function HomeScreen() {
  const t = useT();
  const edition = useEdition();
  const hasWard = usePreferencesStore((s) => s.ward != null);
  const feed = useFeed();
  const breaking = useBreaking();
  const banner = useBanner();
  const [refreshing, setRefreshing] = useState(false);

  const items = feed.data?.pages.flatMap((p) => p.results) ?? [];

  const refresh = async () => {
    setRefreshing(true);
    await Promise.allSettled([feed.refetch(), breaking.refetch(), banner.refetch()]);
    setRefreshing(false);
  };

  if (feed.isPending) {
    return (
      <View style={styles.screen}>
        <OfflineBanner />
        <FeedSkeleton />
      </View>
    );
  }

  if (feed.isError && items.length === 0) {
    return (
      <View style={styles.screen}>
        <OfflineBanner />
        <ErrorState message={apiErrorMessage(feed.error, edition)} onRetry={refresh} />
      </View>
    );
  }

  const header = (
    <View>
      <AppNoticeBanner />
      <View style={styles.headerRow}>
        <LocationChip />
        <ReaderPlaceChip />
      </View>
      <BreakingBar items={breaking.data ?? []} />
      <AdSlot slot="home_top" />
      <BannerCarousel items={banner.data ?? []} />
      <AppText variant="subheading" style={styles.section}>
        {hasWard ? t('latestForYou') : t('nationalFeed')}
      </AppText>
    </View>
  );

  return (
    <View style={styles.screen}>
      <OfflineBanner />
      <FeedList
        items={items}
        header={header}
        empty={<EmptyState message={t('feedEmpty')} />}
        withAds
        refreshing={refreshing}
        onRefresh={refresh}
        onEndReached={() => {
          if (feed.hasNextPage && !feed.isFetchingNextPage && !feed.isFetchNextPageError) feed.fetchNextPage();
        }}
        loadingMore={feed.isFetchingNextPage}
        loadMoreFailed={feed.isFetchNextPageError}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    maxWidth: '100%',
  },
  chipText: { flexShrink: 1 },
  section: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg },
});
