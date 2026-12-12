import { Camera } from 'expo-camera';
import * as Location from 'expo-location';
import { ExpoSpeechRecognitionModule } from 'expo-speech-recognition';
import { Linking } from 'react-native';

import type { PermissionKey, PermissionStatus, Statuses } from './permission-status';

export * from './permission-status';

type Response = { granted: boolean; status: string };
type Call = () => Promise<Response>;

const getters: Record<PermissionKey, Call> = {
  camera: () => Camera.getCameraPermissionsAsync(),
  microphone: () => ExpoSpeechRecognitionModule.getMicrophonePermissionsAsync(),
  speech: () => ExpoSpeechRecognitionModule.getSpeechRecognizerPermissionsAsync(),
  location: () => Location.getForegroundPermissionsAsync(),
};

const requesters: Record<PermissionKey, Call> = {
  camera: () => Camera.requestCameraPermissionsAsync(),
  microphone: () => ExpoSpeechRecognitionModule.requestMicrophonePermissionsAsync(),
  speech: () => ExpoSpeechRecognitionModule.requestSpeechRecognizerPermissionsAsync(),
  location: () => Location.requestForegroundPermissionsAsync(),
};

async function read(call: Call): Promise<PermissionStatus> {
  try {
    const response = await call();
    if (response.granted) return 'granted';
    return response.status === 'undetermined' ? 'undetermined' : 'denied';
  } catch {
    return 'denied';
  }
}

export async function getStatuses(): Promise<Statuses> {
  const [camera, microphone, speech, location] = await Promise.all([
    read(getters.camera),
    read(getters.microphone),
    read(getters.speech),
    read(getters.location),
  ]);
  return { camera, microphone, speech, location };
}

export function requestPermission(key: PermissionKey): Promise<PermissionStatus> {
  return read(requesters[key]);
}

/** iOS shows one dialog at a time, so ask in order: camera, mic, speech, location. */
export async function requestAll(): Promise<Statuses> {
  const camera = await requestPermission('camera');
  const microphone = await requestPermission('microphone');
  const speech = await requestPermission('speech');
  const location = await requestPermission('location');
  return { camera, microphone, speech, location };
}

export function openSettings(): Promise<void> {
  return Linking.openSettings();
}
