import * as ImagePicker from 'expo-image-picker';

/** A photo picked on the device, ready for a multipart upload. */
export interface PickedImage {
  uri: string;
  name: string;
  mimeType: string;
}

export type PickResult = { kind: 'picked'; image: PickedImage } | { kind: 'cancelled' } | { kind: 'denied' };

/**
 * One photo from the gallery or the camera, for a multipart upload. Works in Expo Go.
 * `quality` re-encodes as JPEG to keep uploads small on mobile data; the server still
 * validates type and size.
 */
export async function pickImage(source: 'gallery' | 'camera'): Promise<PickResult> {
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) return { kind: 'denied' };

  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [16, 9] };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || result.assets.length === 0) return { kind: 'cancelled' };

  const asset = result.assets[0];
  const mimeType = asset.mimeType ?? 'image/jpeg';
  const extension = mimeType.split('/')[1] ?? 'jpg';
  // Django's ImageField caps the stored name; keep it short and ASCII.
  const name = asset.fileName && asset.fileName.length <= 60 ? asset.fileName : `cover-${Date.now()}.${extension}`;
  return { kind: 'picked', image: { uri: asset.uri, name, mimeType } };
}
