import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioSource } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { router } from 'expo-router';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useState, type RefObject } from 'react';
import { AccessibilityInfo } from 'react-native';

import { tts } from './api';
import { createSpeaker, TTS_TIMEOUT_MS, type SpeechUse } from './speaker';
import { speechTimeoutMs } from './speech-timing';
import type { ViewRef } from './view-ref';

export function isScreenReaderOn(): Promise<boolean> {
  return AccessibilityInfo.isScreenReaderEnabled();
}

/** Returns an unsubscribe function. */
export function onScreenReaderChange(listener: (on: boolean) => void): () => void {
  const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', listener);
  return () => subscription.remove();
}

/** VoiceOver announcement, queued behind what VoiceOver is already saying unless `cut`. */
export function announce(text: string, { cut = false } = {}): void {
  AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: !cut });
}

/** Runs `begin` and resolves when it calls `done`, when `signal` aborts or after `limitMs`. */
function untilDone(
  signal: AbortSignal,
  limitMs: number,
  begin: (done: (error?: Error) => void) => () => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    let cleanUp = () => {};
    const done = (error?: Error) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      cleanUp();
      if (error) reject(error);
      else resolve();
    };
    const abort = () => done();
    const timer = setTimeout(done, limitMs);
    if (signal.aborted) return done();
    signal.addEventListener('abort', abort);
    try {
      cleanUp = begin(done);
    } catch (error) {
      done(error as Error);
    }
  });
}

// One player for the whole app: removing a player would deactivate the shared audio session.
let player: AudioPlayer | undefined;
let audioFiles = 0;

/** Plays on the shared player until it ends or `signal` aborts. Leaves the audio mode as it is. */
async function playSource(source: AudioSource, limitMs: number, signal: AbortSignal, onStart?: () => void): Promise<void> {
  if (signal.aborted) return;
  const active = (player ??= createAudioPlayer(null, { keepAudioSessionActive: true }));
  await untilDone(signal, limitMs, (done) => {
    let started = false;
    let asked = false;
    // Playing before the file is loaded can swallow its beginning.
    const playWhenLoaded = () => {
      if (asked || !active.isLoaded) return;
      asked = true;
      active.play();
    };
    const subscription = active.addListener('playbackStatusUpdate', (status) => {
      if (status.isLoaded) playWhenLoaded();
      if (status.playing && !started) {
        started = true;
        onStart?.();
      }
      if (status.error) done(new Error(status.error));
      else if (status.didJustFinish) done();
    });
    active.replace(source);
    playWhenLoaded();
    // Nothing was heard: let the iOS voice say it instead.
    const stuck = setTimeout(() => {
      if (!active.playing && active.currentTime === 0) done(new Error('Ses çalınamadı.'));
    }, TTS_TIMEOUT_MS);
    return () => {
      clearTimeout(stuck);
      subscription.remove();
      active.pause();
    };
  });
}

/**
 * The packaged "İBB destek aranıyor" (G39). No setAudioModeAsync here: during a call LiveKit owns
 * the audio session and the output route.
 */
export function playCallAnnouncement(signal: AbortSignal): Promise<void> {
  return playSource(require('../../assets/sounds/ibb-araniyor.mp3'), 6000, signal);
}

async function playAudio(audio: ArrayBuffer, text: string, signal: AbortSignal, onStart?: () => void): Promise<void> {
  const file = new File(Paths.cache, `tts-${++audioFiles}.mp3`);
  try {
    file.create({ overwrite: true });
    await file.write(new Uint8Array(audio));
    // playAndRecord keeps the microphone usable; not through the earpiece means the speaker.
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, shouldRouteThroughEarpiece: false });
    await playSource(file.uri, speechTimeoutMs(text), signal, onStart);
  } finally {
    // The audio can repeat what the camera saw: it is not kept (G13).
    try {
      file.delete();
    } catch {
      // Never written, or the OS cleared its cache.
    }
  }
}

async function speakSystem(text: string, signal: AbortSignal, onStart?: () => void): Promise<void> {
  await Speech.stop();
  await untilDone(signal, speechTimeoutMs(text), (done) => {
    const finished = () => done();
    Speech.speak(text, { language: 'tr-TR', onStart, onDone: finished, onStopped: finished, onError: finished });
    return () => {
      if (signal.aborted) Speech.stop();
    };
  });
}

const speaker = createSpeaker({ fetchAudio: tts, playAudio, speakSystem });

/**
 * Speaks once (K8): VoiceOver announcement when it is on, otherwise the natural voice (G27) or,
 * without it, the iOS one. `systemVoice` skips the natural voice, so the audio session is untouched.
 * Resolves when the speech ends or is stopped. `cut` ends the VoiceOver announcement in progress.
 * `use` sets the natural voice's speed; VoiceOver keeps the user's own rate. `onStart`: it is heard now.
 */
export async function say(
  text: string,
  options: { systemVoice?: boolean; cut?: boolean; use?: SpeechUse; onStart?: () => void } = {},
): Promise<void> {
  const since = speaker.ticket();
  if (!(await isScreenReaderOn())) return speaker.speak(text, { ...options, since });

  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      subscription.remove();
      resolve();
    };
    const timer = setTimeout(done, speechTimeoutMs(text));
    const subscription = AccessibilityInfo.addEventListener('announcementFinished', (event) => {
      if (event.announcement === text) done();
    });
    announce(text, { cut: options.cut });
    options.onStart?.();
  });
}

/** Gets the natural voice ready for a sentence that will be said next. */
export async function prefetchSpeech(text: string, use?: SpeechUse): Promise<void> {
  const since = speaker.ticket();
  if ((await isScreenReaderOn()) || since !== speaker.ticket()) return;
  speaker.prefetch(text, use);
}

export function stopSpeaking(): void {
  speaker.stop();
  Speech.stop();
}

/** Moves VoiceOver focus to the element after the screen transition. Returns a cancel function. */
export function focusFirst(ref: RefObject<ViewRef | null>): () => void {
  const timer = setTimeout(() => {
    if (ref.current) AccessibilityInfo.sendAccessibilityEvent(ref.current, 'focus');
  }, 500);
  return () => clearTimeout(timer);
}

const SETTLE_MS = 1000;

/**
 * For a press that replaces the focused button: VoiceOver reads the new one and would cut off an
 * announcement made at the same moment. Waits for that readout to start; no wait without VoiceOver.
 */
export async function settleFocus(): Promise<void> {
  if (await isScreenReaderOn()) await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
}

/** Two-finger Z (VoiceOver escape): pass to onAccessibilityEscape of a screen's root view. */
export function useEscapeBack(): () => void {
  return useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, []);
}

export function useReduceMotion(): boolean {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => subscription.remove();
  }, []);
  return reduce;
}
