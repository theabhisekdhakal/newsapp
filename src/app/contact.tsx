import { Stack } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { useSubmitEnquiry } from '@/features/feedback/hooks';
import { useT } from '@/i18n';
import { useEdition } from '@/stores/preferences.store';
import { spacing } from '@/theme';

/** "Contact us": lands in the superadmin's Enquiries inbox; replies go by email. */
export default function ContactScreen() {
  const t = useT();
  const edition = useEdition();
  const submit = useSubmitEnquiry();
  const [form, setForm] = useState({ name: '', email: '', phone: '', subject: '', message: '' });
  const [notice, setNotice] = useState<string | null>(null);
  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const send = () => {
    const trimmed = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || undefined,
      subject: form.subject.trim(),
      message: form.message.trim(),
    };
    if (!trimmed.name || !trimmed.email || !trimmed.subject || !trimmed.message) return setNotice(t('fillRequired'));
    setNotice(null);
    submit.mutate(trimmed, {
      onSuccess: () => {
        setForm({ name: '', email: '', phone: '', subject: '', message: '' });
        setNotice(t('enquiryThanks'));
      },
      onError: (e) => setNotice(apiErrorMessage(e, edition)),
    });
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: t('contactUs') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppText tone="muted">{t('contactHint')}</AppText>
        <TextField label={t('name')} value={form.name} onChangeText={set('name')} maxLength={150} />
        <TextField
          label={t('email')}
          value={form.email}
          onChangeText={set('email')}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <TextField label={t('phone')} value={form.phone} onChangeText={set('phone')} keyboardType="phone-pad" maxLength={30} />
        <TextField label={t('subject')} value={form.subject} onChangeText={set('subject')} maxLength={200} />
        <TextField
          label={t('message')}
          value={form.message}
          onChangeText={set('message')}
          multiline
          textAlignVertical="top"
          style={styles.message}
        />
        {notice ? <AppText tone="muted">{notice}</AppText> : null}
        <Button title={t('send')} onPress={send} loading={submit.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md },
  message: { minHeight: 140, paddingTop: spacing.sm },
});
