// Natural voice first, the iOS voice when it is not available (G27). No React Native imports: tested with Node.
import { withTimeout } from './timeout.ts';

export const TTS_TIMEOUT_MS = 3000;

export type SpeakerDeps = {
  fetchAudio: (text: string, signal: AbortSignal) => Promise<ArrayBuffer>;
  /** Resolves when playback ends or `signal` aborts; rejects when the audio cannot be played. */
  playAudio: (audio: ArrayBuffer, text: string, signal: AbortSignal) => Promise<void>;
  /** The iOS voice. Resolves when the speech ends or `signal` aborts. */
  speakSystem: (text: string, signal: AbortSignal) => Promise<void>;
};

export function createSpeaker(deps: SpeakerDeps, timeoutMs = TTS_TIMEOUT_MS) {
  let current: AbortController | undefined;
  let stops = 0;

  const stop = (): void => {
    stops++;
    current?.abort();
  };

  /** Take before any waiting: `speak` then stays silent if `stop` was called in between. */
  const ticket = (): number => stops;

  async function fetchInTime(text: string, signal: AbortSignal): Promise<ArrayBuffer> {
    const request = new AbortController();
    const cancel = () => request.abort();
    signal.addEventListener('abort', cancel);
    try {
      return await withTimeout(deps.fetchAudio(text, request.signal), timeoutMs, 'tts');
    } finally {
      // Ends a request that is still running after the timeout.
      request.abort();
      signal.removeEventListener('abort', cancel);
    }
  }

  /** Speaks once and resolves when the speech ends; a newer call or `stop` cuts it off. */
  async function speak(text: string, { systemVoice = false, since = stops } = {}): Promise<void> {
    if (since !== stops) return;
    current?.abort();
    const controller = new AbortController();
    current = controller;
    const { signal } = controller;
    if (!systemVoice) {
      try {
        const audio = await fetchInTime(text, signal);
        if (!signal.aborted) await deps.playAudio(audio, text, signal);
        return;
      } catch {
        // Falls back to the iOS voice below.
      }
    }
    if (!signal.aborted) await deps.speakSystem(text, signal);
  }

  return { speak, stop, ticket };
}
