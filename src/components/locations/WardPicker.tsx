import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { useDistricts, useMunicipalities, useProvinces, useWards } from '@/features/locations/hooks';
import { useT } from '@/i18n';
import { localDigits, pick } from '@/lib/format';
import { useEdition, type SavedWard } from '@/stores/preferences.store';
import { radius, spacing, useTheme } from '@/theme';

interface Named {
  id: number;
  name: string;
  name_np: string;
}

export interface WardPickerInitial {
  provinceId?: number | null;
  districtId?: number | null;
  municipalityId?: number | null;
  wardId?: number | null;
}

interface Props {
  initial?: WardPickerInitial;
  onSave: (ward: SavedWard) => void;
  saving?: boolean;
}

/** Province → District → Municipality → Ward, each level a searchable list. */
export function WardPicker({ initial, onSave, saving = false }: Props) {
  const t = useT();
  const edition = useEdition();
  const [provinceId, setProvinceId] = useState<number | null>(initial?.provinceId ?? null);
  const [districtId, setDistrictId] = useState<number | null>(initial?.districtId ?? null);
  const [municipalityId, setMunicipalityId] = useState<number | null>(initial?.municipalityId ?? null);
  const [wardId, setWardId] = useState<number | null>(initial?.wardId ?? null);

  const provinces = useProvinces();
  const districts = useDistricts(provinceId);
  const municipalities = useMunicipalities(districtId);
  const wards = useWards(municipalityId);

  const label = (x: Named | undefined) => (x ? pick(x.name, x.name_np, edition) : undefined);
  const province = provinces.data?.find((p) => p.id === provinceId);
  const district = districts.data?.find((d) => d.id === districtId);
  const municipality = municipalities.data?.find((m) => m.id === municipalityId);
  const ward = wards.data?.find((w) => w.id === wardId);

  const wardOptions = useMemo(
    () =>
      (wards.data ?? []).map((w) => ({
        id: w.id,
        name: `Ward ${w.ward_number}`,
        name_np: `वडा ${localDigits(w.ward_number, 'ne')}`,
      })),
    [wards.data],
  );

  const save = () => {
    if (!province || !district || !municipality || !ward) return;
    const named = (x: Named) => ({ id: x.id, name: x.name, name_np: x.name_np });
    onSave({
      id: ward.id,
      wardNumber: ward.ward_number,
      province: named(province),
      district: named(district),
      municipality: named(municipality),
    });
  };

  return (
    <View style={styles.wrap}>
      <SelectField
        label={t('province')}
        value={label(province)}
        options={provinces.data ?? []}
        loading={provinces.isLoading}
        onSelect={(id) => {
          setProvinceId(id);
          setDistrictId(null);
          setMunicipalityId(null);
          setWardId(null);
        }}
      />
      <SelectField
        label={t('district')}
        value={label(district)}
        options={districts.data ?? []}
        loading={districts.isLoading}
        disabled={provinceId == null}
        onSelect={(id) => {
          setDistrictId(id);
          setMunicipalityId(null);
          setWardId(null);
        }}
      />
      <SelectField
        label={t('municipality')}
        value={label(municipality)}
        options={municipalities.data ?? []}
        loading={municipalities.isLoading}
        disabled={districtId == null}
        onSelect={(id) => {
          setMunicipalityId(id);
          setWardId(null);
        }}
      />
      <SelectField
        label={t('ward')}
        value={label(wardOptions.find((w) => w.id === wardId))}
        options={wardOptions}
        loading={wards.isLoading}
        disabled={municipalityId == null}
        searchable={false}
        onSelect={setWardId}
      />
      <Button title={t('saveLocation')} onPress={save} disabled={!ward} loading={saving} style={styles.save} />
    </View>
  );
}

interface SelectFieldProps {
  label: string;
  value?: string;
  options: Named[];
  onSelect: (id: number) => void;
  loading?: boolean;
  disabled?: boolean;
  searchable?: boolean;
}

function SelectField({ label, value, options, onSelect, loading, disabled, searchable = true }: SelectFieldProps) {
  const t = useT();
  const edition = useEdition();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.name.toLowerCase().includes(q) || o.name_np.includes(q));
  }, [options, query]);

  return (
    <View style={styles.field}>
      <AppText variant="label" tone="muted">
        {label}
      </AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[styles.select, { backgroundColor: colors.surface, borderColor: colors.border, opacity: disabled ? 0.5 : 1 }]}>
        <AppText tone={value ? 'default' : 'faint'} style={styles.selectText}>
          {loading && !disabled ? t('loading') : (value ?? t('select'))}
        </AppText>
        <Ionicons name="chevron-down" size={18} color={colors.textFaint} />
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={[styles.modal, { backgroundColor: colors.background }]}>
          <View style={styles.modalHeader}>
            <AppText variant="heading">{label}</AppText>
            <Pressable accessibilityRole="button" accessibilityLabel={t('cancel')} onPress={() => setOpen(false)} hitSlop={12}>
              <Ionicons name="close" size={26} color={colors.text} />
            </Pressable>
          </View>
          {searchable ? (
            <View style={styles.search}>
              <TextField value={query} onChangeText={setQuery} placeholder={t('searchPlaceholder')} autoCorrect={false} />
            </View>
          ) : null}
          <FlatList
            data={filtered}
            keyExtractor={(item) => String(item.id)}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  onSelect(item.id);
                  setQuery('');
                  setOpen(false);
                }}
                style={({ pressed }) => [styles.option, { borderColor: colors.border, opacity: pressed ? 0.6 : 1 }]}>
                <AppText>{pick(item.name, item.name_np, edition)}</AppText>
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  field: { gap: spacing.xs },
  select: {
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectText: { flex: 1 },
  save: { marginTop: spacing.sm },
  modal: { flex: 1 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.lg,
  },
  search: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  option: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
});
