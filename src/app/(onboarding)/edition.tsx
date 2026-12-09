import { getLocales } from 'expo-localization';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { translate } from '@/i18n';
import type { Edition } from '@/lib/edition';
import { usePreferencesStore } from '@/stores/preferences.store';
import { radius, spacing, useTheme } from '@/theme';

const OPTIONS: { value: Edition; title: string; subtitle: string }[] = [
  { value: 'ne', title: 'नेपाली', subtitle: 'नेपाली संस्करण' },
  { value: 'en', title: 'English', subtitle: 'English edition' },
];

/** Suggest Nepali unless the phone is set to English with no Nepali locale. */
function suggestedEdition(): Edition {
  const codes = getLocales().map((l) => l.languageCode);
  return codes.includes('ne') || !codes.includes('en') ? 'ne' : 'en';
}

export default function EditionScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const setEdition = usePreferencesStore((s) => s.setEdition);
  const [choice, setChoice] = useState<Edition>(() => usePreferencesStore.getState().edition ?? suggestedEdition());

  const next = () => {
    setEdition(choice);
    router.push('/(onboarding)/location');
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <AppText variant="title" tone="primary">
          {translate(choice, 'appName')}
        </AppText>
        <AppText variant="heading">{translate(choice, 'chooseEdition')}</AppText>
        <AppText tone="muted">{translate(choice, 'chooseEditionHint')}</AppText>
      </View>
      <View style={styles.options}>
        {OPTIONS.map((option) => {
          const active = option.value === choice;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected: active }}
              onPress={() => setChoice(option.value)}
              style={[
                styles.option,
                { borderColor: active ? colors.primary : colors.border, backgroundColor: colors.surfaceRaised },
              ]}>
              <AppText variant="heading">{option.title}</AppText>
              <AppText tone="muted">{option.subtitle}</AppText>
            </Pressable>
          );
        })}
      </View>
      <Button title={translate(choice, 'continue')} onPress={next} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: spacing.xl, justifyContent: 'space-between' },
  header: { gap: spacing.sm, marginTop: spacing.xxl },
  options: { gap: spacing.md },
  option: { padding: spacing.xl, borderRadius: radius.lg, borderWidth: 2, gap: spacing.xs },
});
