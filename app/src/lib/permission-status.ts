// Pure permission logic and Turkish texts (no React Native imports, tested with Node).

export type PermissionKey = 'camera' | 'microphone' | 'speech' | 'location';
export type PermissionStatus = 'granted' | 'denied' | 'undetermined';
export type Statuses = Record<PermissionKey, PermissionStatus>;

export const PERMISSIONS: { key: PermissionKey; title: string; reason: string }[] = [
  { key: 'camera', title: 'Kamera', reason: 'gördüğünü anlatmak ve görevliye göstermek için' },
  { key: 'microphone', title: 'Mikrofon', reason: 'sorularını duymak ve görüşme için' },
  { key: 'speech', title: 'Konuşma tanıma', reason: 'sesini yazıya çevirmek için' },
  { key: 'location', title: 'Konum', reason: 'nerede olduğunu söylemek, şikayete ve aramaya konumunu eklemek için (yalnızca uygulama açıkken)' },
];

export const CAMERA_DENIED_MESSAGE =
  'Kamera izni kapalı. Gördüğünü anlatabilmem için ayarlardan kamera iznini aç.';

const DENIED_EFFECT: Record<PermissionKey, string> = {
  camera: 'Kamera izni kapalı: gördüğünü anlatamam.',
  microphone: 'Mikrofon izni kapalı: sesini duyamam, butonları kullanabilirsin.',
  speech: 'Konuşma tanıma izni kapalı: sesli soru soramazsın, butonları kullanabilirsin.',
  location: 'Konum izni kapalı: nerede olduğunu söyleyemem, şikayete ve aramaya konum eklenmez.',
};

export function deniedKeys(statuses: Statuses): PermissionKey[] {
  return PERMISSIONS.map((p) => p.key).filter((key) => statuses[key] === 'denied');
}

/** Spoken explanation for every denied permission, or null when none is denied. */
export function deniedMessage(statuses: Statuses): string | null {
  const keys = deniedKeys(statuses);
  return keys.length === 0 ? null : keys.map((key) => DENIED_EFFECT[key]).join(' ');
}

export function canDescribe(statuses: Statuses): boolean {
  return statuses.camera === 'granted';
}

/** A refused voice permission can only be changed in Settings. */
export function listenDenied(statuses: Statuses): boolean {
  return statuses.microphone === 'denied' || statuses.speech === 'denied';
}

/** Voice questions need both the microphone and speech recognition. */
export function canListen(statuses: Statuses): boolean {
  return statuses.microphone === 'granted' && statuses.speech === 'granted';
}
