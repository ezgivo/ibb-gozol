// What is heard and felt during an İBB call (G39). No React Native imports: tested with Node.

export const ANNOUNCEMENT = 'İBB destek aranıyor.';
export const RECONNECTING = 'Bağlantı yeniden kuruluyor.';

export type CallEvent = 'waiting' | 'joined' | 'reconnecting' | 'reconnected' | 'ended';
export type Effect = 'announce' | 'quiet' | 'joinHaptic' | 'endHaptic' | 'notice' | 'cutNotice';
export type FeedbackState = { waited: boolean; joined: boolean; reconnecting: boolean; ended: boolean };

export const INITIAL_STATE: FeedbackState = { waited: false, joined: false, reconnecting: false, ended: false };

/** What an event makes heard or felt; a repeated one does nothing. */
export function step(state: FeedbackState, event: CallEvent): [FeedbackState, Effect[]] {
  if (state.ended) return [state, []];
  switch (event) {
    case 'waiting':
      // Staff who were there first leave nothing to announce.
      return [{ ...state, waited: true }, state.waited || state.joined ? [] : ['announce']];
    case 'joined':
      return [{ ...state, joined: true }, state.joined ? [] : ['quiet', 'joinHaptic']];
    case 'reconnecting':
      return [{ ...state, reconnecting: true }, state.reconnecting ? [] : ['quiet', 'notice']];
    case 'reconnected':
      return [{ ...state, reconnecting: false }, state.reconnecting ? ['cutNotice'] : []];
    case 'ended': {
      const effects: Effect[] = ['quiet'];
      if (state.reconnecting) effects.push('cutNotice');
      // Only a call that was established is felt ending.
      if (state.joined) effects.push('endHaptic');
      return [{ ...state, ended: true }, effects];
    }
  }
}

export type CallFeedbackDeps = {
  screenReaderOn: () => Promise<boolean>;
  /** Plays the packaged announcement; resolves when it ends or `signal` aborts, rejects if it cannot play. */
  playAnnouncement: (signal: AbortSignal) => Promise<void>;
  /** VoiceOver announcement or the iOS voice, never /tts: LiveKit owns the audio session. */
  say: (text: string) => Promise<void>;
  stopSpeaking: () => void;
  haptic: (kind: 'join' | 'end') => void;
};

/** One per call. `warnings` (with 'waiting') are said as their own message after the announcement. */
export function createCallFeedback(deps: CallFeedbackDeps) {
  let state = INITIAL_STATE;
  const announcement = new AbortController();
  const { signal } = announcement;

  async function announce(warnings: string): Promise<void> {
    deps.stopSpeaking();
    const reader = await deps.screenReaderOn();
    if (signal.aborted) return;
    if (reader) await deps.say(ANNOUNCEMENT);
    else {
      await deps.playAnnouncement(signal).catch(() => (signal.aborted ? undefined : deps.say(ANNOUNCEMENT)));
    }
    if (!signal.aborted && warnings) await deps.say(warnings);
  }

  return (event: CallEvent, warnings = ''): void => {
    const [next, effects] = step(state, event);
    state = next;
    for (const effect of effects) {
      if (effect === 'announce') void announce(warnings);
      else if (effect === 'quiet') announcement.abort();
      else if (effect === 'joinHaptic') deps.haptic('join');
      else if (effect === 'endHaptic') deps.haptic('end');
      else if (effect === 'notice') void deps.say(RECONNECTING);
      else deps.stopSpeaking();
    }
  };
}
