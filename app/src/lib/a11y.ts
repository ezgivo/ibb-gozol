import { router } from 'expo-router';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useState, type RefObject } from 'react';
import { AccessibilityInfo } from 'react-native';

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

/** VoiceOver announcement, queued behind what VoiceOver is already saying. */
export function announce(text: string): void {
  AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
}

/**
 * Speaks once (K8): VoiceOver announcement when it is on, otherwise Turkish TTS.
 * Resolves when the speech ends or is stopped.
 */
export async function say(text: string): Promise<void> {
  const screenReader = await isScreenReaderOn();
  if (!screenReader) await Speech.stop();

  return new Promise((resolve) => {
    let subscription: { remove(): void } | undefined;
    const done = () => {
      clearTimeout(timer);
      subscription?.remove();
      resolve();
    };
    const timer = setTimeout(done, speechTimeoutMs(text));

    if (screenReader) {
      subscription = AccessibilityInfo.addEventListener('announcementFinished', (event) => {
        if (event.announcement === text) done();
      });
      announce(text);
    } else {
      Speech.speak(text, { language: 'tr-TR', onDone: done, onStopped: done, onError: done });
    }
  });
}

export function stopSpeaking(): void {
  Speech.stop();
}

/** Moves VoiceOver focus to the element after the screen transition. Returns a cancel function. */
export function focusFirst(ref: RefObject<ViewRef | null>): () => void {
  const timer = setTimeout(() => {
    if (ref.current) AccessibilityInfo.sendAccessibilityEvent(ref.current, 'focus');
  }, 500);
  return () => clearTimeout(timer);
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
