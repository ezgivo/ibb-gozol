// Natural voice first, the iOS voice when it is not available (G27). No React Native imports: tested with Node.
import { withTimeout } from './timeout.ts';

export const TTS_TIMEOUT_MS = 3000;

/** Picks the reading speed on the server (G38); without one the voice speaks at 1.0. */
export type SpeechUse = 'sohbet' | 'sikayet' | 'tur';

export type SpeakerDeps = {
  fetchAudio: (text: string, signal: AbortSignal, use?: SpeechUse) => Promise<ArrayBuffer>;
  /** Resolves when playback ends or `signal` aborts; rejects when the audio cannot be played. */
  playAudio: (audio: ArrayBuffer, text: string, signal: AbortSignal, onStart?: () => void) => Promise<void>;
  /** The iOS voice. Resolves when the speech ends or `signal` aborts. */
  speakSystem: (text: string, signal: AbortSignal, onStart?: () => void) => Promise<void>;
};

export function createSpeaker(deps: SpeakerDeps, timeoutMs = TTS_TIMEOUT_MS) {
  let current: AbortController | undefined;
  let stops = 0;
  // Audio asked for before it is needed, so the next sentence starts without a gap.
  const prepared = new Map<string, { audio: Promise<ArrayBuffer>; request: AbortController }>();
  const keyOf = (text: string, use?: SpeechUse) => `${use ?? ''}\n${text}`;

  const stop = (): void => {
    stops++;
    current?.abort();
    for (const { request } of prepared.values()) request.abort();
    prepared.clear();
  };

  /** Asks for the audio of a sentence that will be spoken next. */
  function prefetch(text: string, use?: SpeechUse): void {
    const key = keyOf(text, use);
    if (prepared.has(key)) return;
    const request = new AbortController();
    const audio = deps.fetchAudio(text, request.signal, use);
    prepared.set(key, { audio, request });
    // A failed one is forgotten; `speak` then asks again.
    audio.catch(() => {
      if (prepared.get(key)?.audio === audio) prepared.delete(key);
    });
  }

  /** Take before any waiting: `speak` then stays silent if `stop` was called in between. */
  const ticket = (): number => stops;

  async function fetchInTime(text: string, signal: AbortSignal, use?: SpeechUse): Promise<ArrayBuffer> {
    const key = keyOf(text, use);
    const ready = prepared.get(key);
    prepared.delete(key);
    const request = ready?.request ?? new AbortController();
    const cancel = () => request.abort();
    signal.addEventListener('abort', cancel);
    try {
      const audio = ready?.audio ?? deps.fetchAudio(text, request.signal, use);
      return await withTimeout(audio, timeoutMs, 'tts');
    } finally {
      // Ends a request that is still running after the timeout.
      request.abort();
      signal.removeEventListener('abort', cancel);
    }
  }

  /** Speaks once and resolves when the speech ends; a newer call or `stop` cuts it off. */
  async function speak(
    text: string,
    {
      systemVoice = false,
      since = stops,
      use,
      onStart,
    }: { systemVoice?: boolean; since?: number; use?: SpeechUse; onStart?: () => void } = {},
  ): Promise<void> {
    if (since !== stops) return;
    current?.abort();
    const controller = new AbortController();
    current = controller;
    const { signal } = controller;
    if (!systemVoice) {
      try {
        const audio = await fetchInTime(text, signal, use);
        if (!signal.aborted) await deps.playAudio(audio, text, signal, onStart);
        return;
      } catch {
        // Falls back to the iOS voice below.
      }
    }
    if (!signal.aborted) await deps.speakSystem(text, signal, onStart);
  }

  return { speak, prefetch, stop, ticket };
}
