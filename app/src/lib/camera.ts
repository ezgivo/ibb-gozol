import type { CameraView } from 'expo-camera';
import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

const MAX_SIDE = 1280;
const PHOTO_TIMEOUT_MS = 10_000;

/** Deletes a local photo (G13). Never throws. */
export function discard(uri: string | null | undefined): void {
  if (!uri) return;
  try {
    new File(uri).delete();
  } catch {
    // Already gone, or the OS cleared its cache.
  }
}

/** The file as a multipart body part (expo/fetch reads its bytes, name and type). */
export function toUpload(uri: string): Blob {
  return new File(uri);
}

/** Takes a photo and returns the uri of a small JPEG copy (K7). The caller must `discard` it. */
export async function takePicture(camera: CameraView | null): Promise<string> {
  if (!camera) throw new Error('Kamera hazır değil.');
  let timer: ReturnType<typeof setTimeout> | undefined;
  // A camera that never answers must not leave the screen "thinking" forever.
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Fotoğraf çekilemedi.')), PHOTO_TIMEOUT_MS);
  });
  const photo = await Promise.race([
    camera.takePictureAsync({ quality: 0.9, shutterSound: false }),
    timeout,
  ]).finally(() => clearTimeout(timer));
  try {
    const context = ImageManipulator.manipulate(photo.uri);
    if (Math.max(photo.width, photo.height) > MAX_SIDE) {
      context.resize(photo.width >= photo.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
    }
    const image = await context.renderAsync();
    const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
    return result.uri;
  } finally {
    discard(photo.uri);
  }
}
