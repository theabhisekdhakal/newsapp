import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet, View } from 'react-native';
import { trackAdClick, type AdSlotName } from '@/features/ads/api';
import { useAds } from '@/features/ads/hooks';
import { radius, spacing, useTheme } from '@/theme';

/** Picked once per launch, so rotation differs between sessions but stays stable while scrolling. */
const LAUNCH_OFFSET = Math.floor(Math.random() * 1000);

/** Default box per slot when the superadmin set no size (width / height). */
const DEFAULT_RATIO: Record<AdSlotName, number> = {
  home_top: 4,
  home_side: 1.2,
  article_inline: 3,
  article_bottom: 3,
};

/**
 * One live ad for the slot — rotated by `seed` and the launch, so each running ad gets shown.
 * Renders nothing while loading, on error, or when the slot is empty: an ad never
 * takes space it can't fill.
 */
export function AdSlot({ slot, seed = 0 }: { slot: AdSlotName; seed?: number }) {
  const { data } = useAds(slot);
  const { colors } = useTheme();
  const ad = data && data.length > 0 ? data[(seed + LAUNCH_OFFSET) % data.length] : null;
  if (!ad) return null;

  const ratio = ad.width && ad.height ? ad.width / ad.height : DEFAULT_RATIO[slot];
  const open = () => {
    trackAdClick(ad.id).catch(() => undefined);
    WebBrowser.openBrowserAsync(ad.link_url).catch(() => undefined);
  };

  return (
    <View style={styles.wrap}>
      <Pressable accessibilityRole="link" accessibilityLabel={ad.advertiser} onPress={open}>
        <Image
          source={ad.image}
          style={[styles.image, { aspectRatio: ratio, backgroundColor: colors.surface }]}
          contentFit="contain"
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  image: { width: '100%', borderRadius: radius.sm },
});
