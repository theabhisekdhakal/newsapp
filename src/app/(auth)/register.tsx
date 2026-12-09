import { useRouter } from 'expo-router';
import { useState } from 'react';
import { apiErrorMessage } from '@/api/errors';
import { AuthForm } from '@/components/accounts/AuthForm';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { useRegister } from '@/features/accounts/hooks';
import { useT } from '@/i18n';
import { useEdition, usePreferencesStore } from '@/stores/preferences.store';

export default function RegisterScreen() {
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const register = useRegister();
  const wardId = usePreferencesStore((s) => s.ward?.id);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');

  const submit = () => {
    register.mutate(
      {
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
        // The device's ward becomes the account's location preference.
        ward: wardId,
      },
      {
        onSuccess: () => {
          if (router.canGoBack()) router.back();
          else router.replace('/');
        },
      },
    );
  };

  return (
    <AuthForm title={t('register')} error={register.isError ? apiErrorMessage(register.error, edition) : null}>
      <TextField label={t('fullName')} value={fullName} onChangeText={setFullName} autoComplete="name" textContentType="name" />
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
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <TextField label={t('phone')} value={phone} onChangeText={setPhone} keyboardType="phone-pad" autoComplete="tel" />
      <Button
        title={t('register')}
        onPress={submit}
        loading={register.isPending}
        disabled={!fullName.trim() || !email.trim() || password.length < 8}
      />
      <Button title={`${t('haveAccount')} ${t('signIn')}`} variant="ghost" onPress={() => router.replace('/(auth)/login')} />
    </AuthForm>
  );
}
