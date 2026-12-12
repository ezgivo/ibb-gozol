// Decides when the user's turn is over (K20, G38). No React Native imports: tested with Node.

export const ENDPOINT = {
  /** Nothing said yet: wait this long. */
  noSpeechMs: 8000,
  /** After speech started: this long without a new or changed transcript closes the turn. */
  silenceMs: 1200,
  /** The turn is delivered no later than this after listening started. */
  capMs: 11000,
  /** After stop(): how long the last words (final result, 'end') may take. */
  closeGraceMs: 500,
};

/** The recognizer must run continuously with interim results: it ends only when told to. */
export type Engine = { start: () => void; stop: () => void; abort: () => void };

export type EndpointHandlers = {
  /** `speechEndedAt`: when the last words were heard. */
  onText: (text: string, speechEndedAt: number) => void;
  /** Nothing was said within the time limit. */
  onSilence: () => void;
  onError: () => void;
};

export type RecognizerEvent =
  | { type: 'start' }
  | { type: 'result'; text: string; isFinal: boolean }
  | { type: 'error'; code: string }
  | { type: 'end' };

// Errors that can arrive instead of 'start', when a session cannot be set up.
const SETUP_ERRORS = ['not-allowed', 'service-not-allowed', 'language-not-supported', 'audio-capture', 'busy'];
// 'no-speech' is handled by 'end'; 'aborted' comes from our own abort.
const IGNORED_ERRORS = ['aborted', 'no-speech', 'speech-timeout'];

/** For comparing transcripts: punctuation and case alone are not new speech. */
const plain = (text: string) =>
  text
    .toLowerCase()
    .replace(/[.,!?;:…"'’“”()-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function createEndpointer(engine: Engine, handlers: EndpointHandlers, log: (line: string) => void = () => {}) {
  let state: 'idle' | 'listening' | 'closing' = 'idle';
  // Native events carry no id. Each recognizer session gets one here, and events belong to the
  // session of the last 'start' event: until the new 'start', they are the older session's.
  let session = 0;
  let live = 0;
  let startedAt = 0;
  let speechAt = 0;
  // Segments iOS already marked final; `text` is these plus the running partial.
  let committed = '';
  let lastSegment = '';
  let text = '';
  let timer: ReturnType<typeof setTimeout> | undefined;

  const note = (what: string) => log(`[listen] +${startedAt ? Date.now() - startedAt : 0}ms #${session} ${what}`);

  const wait = (until: number, then: () => void) => {
    clearTimeout(timer);
    timer = setTimeout(then, Math.max(0, until - Date.now()));
  };

  /** Ends the turn. Only the first caller gets here: the state is checked by everyone. */
  const finish = (failed = false) => {
    state = 'idle';
    clearTimeout(timer);
    note(failed ? 'turn: error' : text ? `turn: "${text}"` : 'turn: silence');
    if (failed) handlers.onError();
    else if (text) handlers.onText(text, speechAt);
    else handlers.onSilence();
  };

  /** The time is up, but the recognizer is still running: free the microphone first. */
  const giveUp = () => {
    engine.abort();
    finish();
  };

  /** Closes the microphone; stop() still delivers what was heard. */
  const close = () => {
    state = 'closing';
    note('stop');
    wait(Date.now() + ENDPOINT.closeGraceMs, giveUp);
    engine.stop();
  };

  const schedule = () => {
    const quiet = text ? speechAt + ENDPOINT.silenceMs : startedAt + ENDPOINT.noSpeechMs;
    wait(Math.min(quiet, startedAt + ENDPOINT.capMs - ENDPOINT.closeGraceMs), close);
  };

  const run = () => {
    session++;
    try {
      engine.start();
    } catch {
      finish(true);
    }
  };

  const hear = (heard: string, isFinal: boolean) => {
    const segment = heard.trim();
    if (!segment) return;
    const before = plain(text);
    const done = plain(committed);
    const next = plain(segment);
    // iOS 18 starts a new transcript after a pause; other versions repeat everything heard so far.
    if (!done || next === done || next.startsWith(`${done} `)) {
      text = segment;
      if (isFinal) {
        committed = segment;
        lastSegment = segment;
      }
    } else if (next !== plain(lastSegment)) {
      text = `${committed} ${segment}`;
      if (isFinal) {
        committed = text;
        lastSegment = segment;
      }
    }
    if (plain(text) !== before) speechAt = Date.now();
  };

  return {
    start() {
      if (state !== 'idle') engine.abort();
      clearTimeout(timer);
      state = 'listening';
      startedAt = Date.now();
      speechAt = 0;
      committed = '';
      lastSegment = '';
      text = '';
      schedule();
      run();
      note('listen');
    },

    cancel() {
      if (state === 'idle') return;
      state = 'idle';
      clearTimeout(timer);
      note('cancel');
      engine.abort();
    },

    event(event: RecognizerEvent) {
      if (event.type === 'start') live = session;
      // Logged even when ignored below, so the device's real event order can be read.
      note(
        event.type === 'result'
          ? `${event.isFinal ? 'final' : 'interim'} "${event.text}"`
          : event.type === 'error'
            ? `error ${event.code}`
            : event.type,
      );
      if (state === 'idle') return;
      const stale = live !== session;

      if (event.type === 'error') {
        if (IGNORED_ERRORS.includes(event.code) || (stale && !SETUP_ERRORS.includes(event.code))) return;
        engine.abort();
        // What was already heard is not thrown away.
        finish(!text);
      } else if (stale) {
        return;
      } else if (event.type === 'result') {
        hear(event.text, event.isFinal);
        if (state === 'listening') {
          // A final result here is only iOS marking a pause: the user may go on.
          schedule();
        } else if (event.isFinal && text) {
          // After stop() the final result is the whole answer.
          giveUp();
        }
      } else if (event.type === 'end') {
        const early = Date.now() < startedAt + ENDPOINT.noSpeechMs - 500;
        // The recognizer gave up on its own before anything was said.
        if (state === 'listening' && !text && early) run();
        else finish();
      }
    },
  };
}
