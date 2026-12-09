import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import type { NewsListItem } from '@/features/news/types';
import { pick } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { radius, spacing, useTheme } from '@/theme';

/** The homepage banner stories (≤ 3), swipeable, with the headline over the image. */
export function BannerCarousel({ items }: { items: NewsListItem[] }) {
  const { width } = useWindowDimensions();
  const edition = useEdition();
  const router = useRouter();
  const { colors } = useTheme();
  const [index, setIndex] = useState(0);
  if (items.length === 0) return null;
  const cardWidth = width - spacing.lg * 2;

  return (
    <View style={styles.wrap}>
      <FlatList
        data={items}
        horizontal
        pagingEnabled
        snapToInterval={cardWidth + spacing.sm}
        decelerationRate="fast"
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}
        keyExtractor={(item) => String(item.id)}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / (cardWidth + spacing.sm)))}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push({ pathname: '/news/[slug]', params: { slug: item.slug } })}
            style={[styles.card, { width: cardWidth, backgroundColor: colors.skeleton }]}>
            {item.cover_image ? (
              <Image source={item.cover_image} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
            ) : null}
            <View style={[styles.caption, { backgroundColor: colors.overlay }]}>
              <AppText variant="subheading" tone="inverse" numberOfLines={3}>
                {pick(item.title, item.title_np, edition)}
              </AppText>
            </View>
          </Pressable>
        )}
      />
      {items.length > 1 ? (
        <View style={styles.dots}>
          {items.map((item, i) => (
            <View key={item.id} style={[styles.dot, { backgroundColor: i === index ? colors.primary : colors.border }]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: spacing.md, gap: spacing.sm },
  card: { aspectRatio: 16 / 10, borderRadius: radius.md, overflow: 'hidden', justifyContent: 'flex-end' },
  caption: { padding: spacing.md },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4 },
});
