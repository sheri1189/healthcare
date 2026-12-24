import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';

import { extensionFor, normalizeMime, type PickedFile } from './schema';

export type PickResult =
  | { status: 'picked'; file: PickedFile }
  | { status: 'cancelled' }
  | { status: 'denied'; source: 'camera' | 'photos' };

const IMAGE_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  quality: 0.7,
  allowsEditing: true,
  exif: false,
};

const fromAsset = (asset: ImagePicker.ImagePickerAsset): PickedFile => {
  const mimeType = normalizeMime(asset.mimeType, asset.uri);
  return {
    uri: asset.uri,
    name: `scan.${extensionFor(mimeType)}`,
    mimeType,
    size: asset.fileSize ?? null,
  };
};

export async function takePhoto(): Promise<PickResult> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    return { status: 'denied', source: 'camera' };
  }
  const result = await ImagePicker.launchCameraAsync(IMAGE_OPTIONS);
  if (result.canceled || result.assets.length === 0) {
    return { status: 'cancelled' };
  }
  return { status: 'picked', file: fromAsset(result.assets[0]) };
}

export async function choosePhoto(): Promise<PickResult> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return { status: 'denied', source: 'photos' };
  }
  const result = await ImagePicker.launchImageLibraryAsync(IMAGE_OPTIONS);
  if (result.canceled || result.assets.length === 0) {
    return { status: 'cancelled' };
  }
  return { status: 'picked', file: fromAsset(result.assets[0]) };
}

export async function choosePdf(): Promise<PickResult> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/jpeg', 'image/png'],
    copyToCacheDirectory: true,
  });
  if (result.canceled || result.assets.length === 0) {
    return { status: 'cancelled' };
  }
  const asset = result.assets[0];
  const mimeType = normalizeMime(asset.mimeType, asset.name);
  return {
    status: 'picked',
    file: { uri: asset.uri, name: asset.name, mimeType, size: asset.size ?? null },
  };
}
