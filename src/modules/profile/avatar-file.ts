import * as FileSystem from 'expo-file-system/legacy';

// The picker returns a cache URI the OS may clear, so the photo is copied here.
const AVATAR_DIR = `${FileSystem.documentDirectory}avatar/`;

/** Returns the new URI; earlier avatar copies are removed. */
export async function persistAvatarPhoto(sourceUri: string): Promise<string> {
  const dirInfo = await FileSystem.getInfoAsync(AVATAR_DIR);
  if (!dirInfo.exists) {
    await FileSystem.makeDirectoryAsync(AVATAR_DIR, { intermediates: true });
  }

  const extension = /\.(\w+)(?:\?.*)?$/.exec(sourceUri)?.[1] ?? 'jpg';
  // Fresh name per pick, so expo-image doesn't serve the old avatar from cache.
  const fileName = `avatar-${Date.now()}.${extension}`;
  const target = AVATAR_DIR + fileName;
  await FileSystem.copyAsync({ from: sourceUri, to: target });

  const files = await FileSystem.readDirectoryAsync(AVATAR_DIR);
  await Promise.all(
    files
      .filter((file) => file !== fileName)
      .map((file) => FileSystem.deleteAsync(AVATAR_DIR + file, { idempotent: true }))
  );
  return target;
}

/** False also when the check itself fails. */
export async function avatarPhotoExists(uri: string): Promise<boolean> {
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists;
  } catch {
    return false;
  }
}
