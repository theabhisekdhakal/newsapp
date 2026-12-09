import { Stack } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { useSubmitFeedback } from '@/features/feedback/hooks';
import { useT } from '@/i18n';
import { useEdition } from '@/stores/preferences.store';
import { spacing } from '@/theme';

export default function FeedbackScreen() {
  const t = useT();
  const edition = useEdition();
  const submit = useSubmitFeedback();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState<string | null>(null);

  const send = () => {
    if (!message.trim()) return setNotice(t('fillRequired'));
    setNotice(null);
    submit.mutate(
      { name: name.trim() || undefined, email: email.trim() || undefined, message: message.trim() },
      {
        onSuccess: () => {
          setMessage('');
          setNotice(t('feedbackThanks'));
        },
        onError: (e) => setNotice(apiErrorMessage(e, edition)),
      },
    );
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: t('sendFeedback') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppText tone="muted">{t('feedbackHint')}</AppText>
        <TextField label={t('nameOptional')} value={name} onChangeText={setName} maxLength={150} />
        <TextField
          label={t('emailOptional')}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <TextField label={t('message')} value={message} onChangeText={setMessage} multiline textAlignVertical="top" style={styles.message} />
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
