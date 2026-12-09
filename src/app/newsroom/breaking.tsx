import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { LOCATION_SCOPES, SCOPE_LABEL, SCOPES } from '@/components/newsroom/labels';
import { WardField } from '@/components/newsroom/WardField';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { SelectSheet, type SelectOption } from '@/components/ui/SelectSheet';
import { TextField } from '@/components/ui/TextField';
import { useCategories } from '@/features/news/hooks';
import type { ScopeLevel } from '@/features/news/types';
import { useCreateArticle } from '@/features/newsroom/hooks';
import { breakingPayload } from '@/features/newsroom/payload';
import { useT } from '@/i18n';
import { pick } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { spacing } from '@/theme';

/** A headline-only breaking story: live at once, details added later from My articles. */
export default function BreakingScreen() {
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const categories = useCategories();
  const create = useCreateArticle();
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [scope, setScope] = useState<ScopeLevel>('national');
  const [wardId, setWardId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const options = useMemo<SelectOption<number>[]>(
    () =>
      (categories.data ?? []).flatMap((c) => [
        { value: c.id, label: pick(c.name, c.name_np, edition) },
        ...c.children.map((child) => ({ value: child.id, label: pick(child.name, child.name_np, edition), nested: true })),
      ]),
    [categories.data, edition],
  );

  const submit = () => {
    if (!title.trim()) return setError(t('missingTitle'));
    if (categoryId === null) return setError(t('missingCategory'));
    setError(null);
    create.mutate(breakingPayload({ title, categoryId, scope, wardId }, edition), {
      onSuccess: () => router.back(),
      onError: (e) => setError(apiErrorMessage(e, edition)),
    });
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <Stack.Screen options={{ title: t('breakingHeadline') }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <AppText tone="muted">{t('breakingHint')}</AppText>
        <TextField label={t('headline')} value={title} onChangeText={setTitle} maxLength={255} multiline />
        <SelectSheet label={t('category')} placeholder={t('chooseCategory')} options={options} value={categoryId} onChange={setCategoryId} />
        <SelectSheet<ScopeLevel>
          label={t('reach')}
          placeholder={t('select')}
          options={SCOPES.map((s) => ({ value: s, label: t(SCOPE_LABEL[s]) }))}
          value={scope}
          onChange={setScope}
        />
        <WardField wardId={wardId} onChange={setWardId} required={LOCATION_SCOPES.includes(scope)} />
        {error ? <AppText tone="primary">{error}</AppText> : null}
        <Button title={t('publishHeadline')} onPress={submit} loading={create.isPending} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
});
