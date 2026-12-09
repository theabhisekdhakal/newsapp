import { Stack, useRouter } from 'expo-router';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { apiErrorMessage } from '@/api/errors';
import { LEVEL_LABEL } from '@/components/newsroom/labels';
import { MemberAvatar } from '@/components/team/MemberAvatar';
import { AppText } from '@/components/ui/AppText';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/States';
import { useTeam } from '@/features/team/hooks';
import { useT } from '@/i18n';
import { pick } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { spacing, useTheme } from '@/theme';

/** The edition's newsroom, in the server's order (Editor-in-Chief first, then by seniority). */
export default function TeamScreen() {
  const t = useT();
  const edition = useEdition();
  const router = useRouter();
  const { colors } = useTheme();
  const team = useTeam();

  return (
    <>
      <Stack.Screen options={{ title: t('ourTeam') }} />
      {team.isPending ? (
        <LoadingState />
      ) : team.isError ? (
        <ErrorState message={apiErrorMessage(team.error, edition)} onRetry={() => team.refetch()} />
      ) : (
        <FlatList
          data={team.data}
          keyExtractor={(m) => String(m.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<EmptyState icon="people-outline" message={t('teamEmpty')} />}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/team/[id]', params: { id: String(item.id) } })}
              style={({ pressed }) => [styles.row, { borderColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
              <MemberAvatar uri={item.photo} size={52} />
              <View style={styles.text}>
                <AppText variant="label">{pick(item.full_name, item.full_name_np, edition)}</AppText>
                <AppText variant="caption" tone="muted">
                  {item.is_editor_in_chief ? t('editorInChief') : item.designation || (item.level ? t(LEVEL_LABEL[item.level]) : '')}
                </AppText>
              </View>
            </Pressable>
          )}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  list: { flexGrow: 1, paddingBottom: spacing.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1, gap: 2 },
});
