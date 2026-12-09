import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WardPicker } from '@/components/locations/WardPicker';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { useResolvedWard } from '@/features/locations/hooks';
import { useT } from '@/i18n';
import { pick } from '@/lib/format';
import { useEdition } from '@/stores/preferences.store';
import { radius, spacing, useTheme } from '@/theme';

interface Props {
  wardId: number | null;
  onChange: (wardId: number | null) => void;
  required: boolean;
  error?: string | null;
}

/** Where a story happened — the ward drives the server's location ranking. */
export function WardField({ wardId, onChange, required, error }: Props) {
  const t = useT();
  const edition = useEdition();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const ward = useResolvedWard(wardId);

  const label = ward.data
    ? `${t('wardN', { n: ward.data.wardNumber })}, ${pick(ward.data.municipality.name, ward.data.municipality.name_np, edition)}, ${pick(ward.data.district.name, ward.data.district.name_np, edition)}`
    : wardId != null
      ? t('loading')
      : t('notSet');

  return (
    <View style={styles.wrap}>
      <AppText variant="label" tone="muted">
        {t('storyLocation')}
      </AppText>
      <View style={[styles.box, { backgroundColor: colors.surface, borderColor: error ? colors.primary : colors.border }]}>
        <AppText tone={wardId != null ? 'default' : 'faint'}>{label}</AppText>
        {required ? (
          <AppText variant="caption" tone="muted">
            {t('storyLocationHint')}
          </AppText>
        ) : null}
        <View style={styles.buttons}>
          <Button title={wardId != null ? t('change') : t('chooseWard')} variant="secondary" onPress={() => setOpen(true)} style={styles.flex} />
          {wardId != null ? <Button title={t('clear')} variant="ghost" onPress={() => onChange(null)} /> : null}
        </View>
      </View>
      {error ? (
        <AppText variant="caption" tone="primary">
          {error}
        </AppText>
      ) : null}

      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={[styles.sheet, { backgroundColor: colors.background }]}>
          <View style={styles.header}>
            <AppText variant="subheading">{t('chooseWard')}</AppText>
            <Button title={t('cancel')} variant="ghost" onPress={() => setOpen(false)} />
          </View>
          <ScrollView contentContainerStyle={styles.picker} keyboardShouldPersistTaps="handled">
            <WardPicker
              initial={
                ward.data
                  ? {
                      provinceId: ward.data.province.id,
                      districtId: ward.data.district.id,
                      municipalityId: ward.data.municipality.id,
                      wardId: ward.data.id,
                    }
                  : undefined
              }
              onSave={(picked) => {
                onChange(picked.id);
                setOpen(false);
              }}
            />
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  box: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  sheet: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: spacing.lg },
  picker: { padding: spacing.lg },
});
