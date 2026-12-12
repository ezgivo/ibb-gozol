import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { useCallback, useEffect, useRef } from 'react';

const SILENCE_MS = 8000;
// If the recognizer never sends 'end' after stop(), the turn is closed anyway.
const HARD_STOP_MS = SILENCE_MS + 3000;

type Handlers = {
  onText: (text: string) => void;
  /** Nothing was said within the time limit. */
  onSilence: () => void;
  onError: () => void;
};

function startRecognizer(): void {
  ExpoSpeechRecognitionModule.start({
    lang: 'tr-TR',
    interimResults: false,
    continuous: false,
    requiresOnDeviceRecognition: false,
    addsPunctuation: true,
    iosCategory: {
      category: 'playAndRecord',
      categoryOptions: ['defaultToSpeaker', 'allowBluetooth'],
      mode: 'default',
    },
  });
}

/**
 * One utterance in Turkish. The caller must not call `start` while the app is speaking.
 * The iOS recognizer gives up after about 3 s of silence, so it is restarted until 8 s have passed.
 */
export function useListen(handlers: Handlers) {
  const state = useRef({ active: false, started: false, text: '', deadline: 0 });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hardTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(handlers);
  useEffect(() => {
    latest.current = handlers;
  });

  const close = useCallback(() => {
    state.current.active = false;
    clearTimeout(timer.current);
    clearTimeout(hardTimer.current);
  }, []);

  const run = useCallback(() => {
    state.current.started = false;
    try {
      startRecognizer();
    } catch {
      close();
      latest.current.onError();
    }
  }, [close]);

  const start = useCallback(() => {
    clearTimeout(timer.current);
    clearTimeout(hardTimer.current);
    state.current = { active: true, started: false, text: '', deadline: Date.now() + SILENCE_MS };
    // stop() still delivers what was heard; the 'end' event finishes the turn.
    timer.current = setTimeout(() => ExpoSpeechRecognitionModule.stop(), SILENCE_MS);
    // Watchdog: a lost 'end' event (e.g. stop() between two restarts) must not lock the screen.
    hardTimer.current = setTimeout(() => {
      if (!state.current.active) return;
      const { text } = state.current;
      close();
      ExpoSpeechRecognitionModule.abort();
      if (text) latest.current.onText(text);
      else latest.current.onSilence();
    }, HARD_STOP_MS);
    run();
  }, [run]);

  const cancel = useCallback(() => {
    if (!state.current.active) return;
    close();
    ExpoSpeechRecognitionModule.abort();
  }, [close]);

  useEffect(() => cancel, [cancel]);

  useSpeechRecognitionEvent('start', () => {
    state.current.started = true;
  });

  useSpeechRecognitionEvent('result', (event) => {
    const text = event.results[0]?.transcript.trim();
    if (state.current.active && text) state.current.text = text;
  });

  useSpeechRecognitionEvent('error', (event) => {
    // Silence is handled by 'end'; 'aborted' comes from our own cancel.
    if (!state.current.active || ['no-speech', 'speech-timeout', 'aborted'].includes(event.error)) return;
    close();
    latest.current.onError();
  });

  useSpeechRecognitionEvent('end', () => {
    const { active, started, text, deadline } = state.current;
    // An 'end' before our 'start' belongs to an earlier, cancelled session.
    if (!active || !started) return;
    if (text) {
      close();
      latest.current.onText(text);
    } else if (Date.now() < deadline - 500) {
      run();
    } else {
      close();
      latest.current.onSilence();
    }
  });

  return { start, cancel };
}
