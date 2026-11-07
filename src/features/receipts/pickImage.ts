import * as ImagePicker from 'expo-image-picker';
import type { ReceiptImage } from './types';

export type PickSource = 'camera' | 'library';

export class CameraPermissionError extends Error {
  constructor() {
    super('Camera permission denied');
    this.name = 'CameraPermissionError';
  }
}

/**
 * Opens the camera or the photo library. Images are downscaled by the picker's quality
 * setting and returned with base64 so the REST extractor can upload them directly.
 */
export async function pickReceiptImage(source: PickSource): Promise<ReceiptImage | null> {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, base64: true, exif: false };
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new CameraPermissionError();
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, mimeType: asset.mimeType ?? 'image/jpeg', base64: asset.base64 ?? null };
}
