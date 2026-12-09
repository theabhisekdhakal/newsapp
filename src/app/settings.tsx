import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { useT } from '@/i18n';
import type { Edition } from '@/lib/edition';
import { usePreferencesStore, type ThemePreference } from '@/stores/preferences.store';
import { spacing } from '@/theme';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="label" tone="muted">
        {title}
      </AppText>
      {children}
    </View>
  );
}

export default function SettingsScreen() {
  const t = useT();
  const { edition, theme, textScale, setEdition, setTheme, setTextScale } = usePreferencesStore();

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: t('settings') }} />
      <Section title={t('edition')}>
        {/* Switching edition changes every edition-keyed cache; the other edition's session stays signed in. */}
        <Segmented<Edition>
          value={edition ?? 'ne'}
          onChange={setEdition}
          options={[
            { value: 'ne', label: 'नेपाली' },
            { value: 'en', label: 'English' },
          ]}
        />
      </Section>
      <Section title={t('theme')}>
        <Segmented<ThemePreference>
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'system', label: t('themeSystem') },
            { value: 'light', label: t('themeLight') },
            { value: 'dark', label: t('themeDark') },
          ]}
        />
      </Section>
      <Section title={t('textSize')}>
        <View style={styles.row}>
          <Button title={t('smaller')} variant="secondary" onPress={() => setTextScale(textScale - 0.1)} style={styles.flex} />
          <Button title={t('larger')} variant="secondary" onPress={() => setTextScale(textScale + 0.1)} style={styles.flex} />
        </View>
        <AppText scaled>{t('setLocationHint')}</AppText>
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.xl },
  section: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
