import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { useT } from '@/i18n';
import { useEdition } from '@/stores/preferences.store';
import { spacing } from '@/theme';

/** Shared shell for login and register: title, edition note, fields, error line. */
export function AuthForm({ title, error, children }: { title: string; error?: string | null; children: ReactNode }) {
  const t = useT();
  const edition = useEdition();
  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <AppText variant="title">{title}</AppText>
          <AppText tone="muted">{t('accountEditionNote', { edition: edition === 'ne' ? 'नेपाली' : 'English' })}</AppText>
        </View>
        {children}
        {error ? <AppText tone="primary">{error}</AppText> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.lg },
  header: { gap: spacing.sm, marginBottom: spacing.sm },
});
