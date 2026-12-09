import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n';
import { pickImage, type PickedImage } from '@/lib/pick-image';
import { radius, spacing, useTheme } from '@/theme';

interface Props {
  /** The saved cover on an edit (URL), shown until a new one is picked. */
  existingUrl: string | null;
  picked: PickedImage | null;
  onPick: (image: PickedImage) => void;
  error?: string | null;
}

export function CoverField({ existingUrl, picked, onPick, error }: Props) {
  const t = useT();
  const { colors } = useTheme();
  const [denied, setDenied] = useState(false);
  const preview = picked?.uri ?? existingUrl;

  const choose = async (source: 'gallery' | 'camera') => {
    const result = await pickImage(source);
    setDenied(result.kind === 'denied');
    if (result.kind === 'picked') onPick(result.image);
  };

  return (
    <View style={styles.wrap}>
      <AppText variant="label" tone="muted">
        {t('coverPhoto')}
      </AppText>
      {preview ? (
        <Image source={preview} style={[styles.preview, { backgroundColor: colors.skeleton }]} contentFit="cover" />
      ) : null}
      <View style={styles.buttons}>
        <Button title={t('gallery')} variant="secondary" onPress={() => choose('gallery')} style={styles.flex} />
        <Button title={t('camera')} variant="secondary" onPress={() => choose('camera')} style={styles.flex} />
      </View>
      {denied || error ? (
        <AppText variant="caption" tone="primary">
          {denied ? t('photoDenied') : error}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  preview: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
