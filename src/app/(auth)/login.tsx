import { useRouter } from 'expo-router';
import { useState } from 'react';
import { apiErrorMessage } from '@/api/errors';
import { AuthForm } from '@/components/accounts/AuthForm';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { useLogin } from '@/features/accounts/hooks';
import { resolveWard } from '@/features/locations/hooks';
import { useT } from '@/i18n';
import { useEdition, usePreferencesStore } from '@/stores/preferences.store';

export default function LoginScreen() {
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const login = useLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const submit = () => {
    login.mutate(
      { email: email.trim(), password },
      {
        onSuccess: async (user) => {
          // The account's saved ward wins over an unset device; the device's wins otherwise.
          const prefs = usePreferencesStore.getState();
          if (user.ward && !prefs.ward) {
            await resolveWard(user.ward).then(prefs.setWard).catch(() => undefined);
          }
          if (router.canGoBack()) router.back();
          else router.replace('/');
        },
      },
    );
  };

  return (
    <AuthForm title={t('signIn')} error={login.isError ? apiErrorMessage(login.error, edition) : null}>
      <TextField
        label={t('email')}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
      />
      <TextField
        label={t('password')}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        onSubmitEditing={submit}
      />
      <Button title={t('signIn')} onPress={submit} loading={login.isPending} disabled={!email.trim() || !password} />
      <Button title={`${t('noAccount')} ${t('register')}`} variant="ghost" onPress={() => router.replace('/(auth)/register')} />
    </AuthForm>
  );
}
