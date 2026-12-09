import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { locateReader } from '@/features/locations/device-location';
import { useT, type StringKey } from '@/i18n';
import { useSaveWard } from '@/hooks/useSaveWard';
import { usePreferencesStore, type SavedWard } from '@/stores/preferences.store';
import { spacing } from '@/theme';
import { WardPicker, type WardPickerInitial } from './WardPicker';

/**
 * "Use my location" + the ward picker. Shared by onboarding and the change-location
 * screen; `onDone` runs after the ward is saved.
 */
export function LocationSetup({ onDone }: { onDone: (ward: SavedWard) => void }) {
  const t = useT();
  const saveWard = useSaveWard();
  const current = usePreferencesStore((s) => s.ward);
  const [initial, setInitial] = useState<WardPickerInitial>({
    provinceId: current?.province.id,
    districtId: current?.district.id,
    municipalityId: current?.municipality.id,
    wardId: current?.id,
  });
  // Remounts the picker when GPS fills new starting values.
  const [pickerKey, setPickerKey] = useState(0);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState<StringKey | null>(null);

  const locateMe = async () => {
    setLocating(true);
    setMessage(null);
    try {
      const result = await locateReader();
      if (result.status === 'ok') {
        setInitial({
          provinceId: result.district.province,
          districtId: result.district.id,
          municipalityId: result.municipality?.id ?? null,
          wardId: null,
        });
        setPickerKey((k) => k + 1);
        setMessage('locationFound');
      } else {
        setMessage(
          result.status === 'denied' ? 'locationDenied' : result.status === 'outside' ? 'locationOutside' : 'locationUnavailable',
        );
      }
    } catch {
      setMessage('locationUnavailable');
    } finally {
      setLocating(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Button
        title={locating ? t('locating') : t('useMyLocation')}
        variant="secondary"
        onPress={locateMe}
        loading={locating}
      />
      {message ? <AppText tone="muted">{t(message)}</AppText> : null}
      <WardPicker
        key={pickerKey}
        initial={initial}
        saving={saveWard.isPending}
        onSave={(ward) => saveWard.mutate(ward, { onSuccess: onDone })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
});
