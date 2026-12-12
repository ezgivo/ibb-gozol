import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef, useState } from 'react';

import { createEndpointer, type EndpointHandlers } from './endpoint';

// Event order and timing in the console, for measuring on a device. Off in Release builds.
const DEBUG_LOG = __DEV__;

const engine = {
  start: () =>
    ExpoSpeechRecognitionModule.start({
      lang: 'tr-TR',
      // Both are needed to see pauses and keep listening through them; lib/endpoint ends the turn.
      interimResults: true,
      continuous: true,
      requiresOnDeviceRecognition: false,
      addsPunctuation: true,
      iosCategory: {
        category: 'playAndRecord',
        categoryOptions: ['defaultToSpeaker', 'allowBluetooth'],
        mode: 'default',
      },
    }),
  stop: () => ExpoSpeechRecognitionModule.stop(),
  abort: () => ExpoSpeechRecognitionModule.abort(),
};

/** One utterance in Turkish. The caller must not call `start` while the app is speaking. */
export function useListen(handlers: EndpointHandlers) {
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });

  const [endpointer] = useState(() =>
    createEndpointer(
      engine,
      {
        onText: (text, speechEndedAt) => latest.current.onText(text, speechEndedAt),
        onSilence: () => latest.current.onSilence(),
        onError: () => latest.current.onError(),
      },
      DEBUG_LOG ? console.log : undefined,
    ),
  );

  const start = useCallback(() => endpointer.start(), [endpointer]);
  const cancel = useCallback(() => endpointer.cancel(), [endpointer]);

  useEffect(() => cancel, [cancel]);

  useSpeechRecognitionEvent('start', () => endpointer.event({ type: 'start' }));
  useSpeechRecognitionEvent('result', (event) =>
    endpointer.event({ type: 'result', text: event.results[0]?.transcript ?? '', isFinal: event.isFinal }),
  );
  useSpeechRecognitionEvent('error', (event) => endpointer.event({ type: 'error', code: event.error }));
  useSpeechRecognitionEvent('end', () => endpointer.event({ type: 'end' }));

  return { start, cancel };
}
