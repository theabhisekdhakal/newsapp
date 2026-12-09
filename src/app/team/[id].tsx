import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { LEVEL_LABEL } from '@/components/newsroom/labels';
import { MemberAvatar } from '@/components/team/MemberAvatar';
import { AppText } from '@/components/ui/AppText';
import { ErrorState, LoadingState } from '@/components/ui/States';
import { useTeamMember } from '@/features/team/hooks';
import { useT } from '@/i18n';
import { pick } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { spacing } from '@/theme';

export default function TeamMemberScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const t = useT();
  const edition = useEdition();
  const member = useTeamMember(Number(id) || 0);

  if (member.isPending) return <LoadingState />;
  if (member.isError) return <ErrorState message={apiErrorMessage(member.error, edition)} onRetry={() => member.refetch()} />;

  const m = member.data;
  const name = pick(m.full_name, m.full_name_np, edition);
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: name }} />
      <MemberAvatar uri={m.photo} size={120} />
      <AppText variant="heading" style={styles.center}>
        {name}
      </AppText>
      <AppText tone="muted" style={styles.center}>
        {m.is_editor_in_chief ? t('editorInChief') : m.designation || (m.level ? t(LEVEL_LABEL[m.level]) : '')}
      </AppText>
      {m.bio ? <AppText style={styles.bio}>{m.bio}</AppText> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, gap: spacing.md, alignItems: 'center' },
  center: { textAlign: 'center' },
  bio: { alignSelf: 'stretch' },
});
