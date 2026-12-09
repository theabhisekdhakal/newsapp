import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import type { ScopeLevel } from '@/features/news/types';
import { useEdition } from '@/stores/preferences.store';
import { radius, useTheme } from '@/theme';

/** Same words as the web's `scopeLabel` — `international` reads "World". */
const LABELS: Record<ScopeLevel, { en: string; ne: string }> = {
  ward: { en: 'Ward', ne: 'वडा' },
  district: { en: 'District', ne: 'जिल्ला' },
  province: { en: 'Province', ne: 'प्रदेश' },
  national: { en: 'National', ne: 'राष्ट्रिय' },
  international: { en: 'World', ne: 'विश्व' },
};

/** Local scopes stand out in the brand colour — they're the point of the app. */
export function ScopeBadge({ scope }: { scope: ScopeLevel }) {
  const edition = useEdition();
  const { colors } = useTheme();
  const local = scope === 'ward' || scope === 'district' || scope === 'province';
  return (
    <View style={[styles.badge, { backgroundColor: local ? colors.primary : colors.surface }]}>
      <AppText variant="caption" tone={local ? 'inverse' : 'muted'} style={styles.text}>
        {LABELS[scope][edition]}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.sm },
  text: { fontWeight: '600' },
});
