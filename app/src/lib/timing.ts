// How long each part of a spoken turn takes, and the notice for a long wait (G38). Tested with Node.

export const WAIT_NOTICE_MS = 2000;
export const WAIT_MESSAGE = 'Bakıyorum.';

/** Times in ms since the epoch. */
export type TurnTimes = {
  /** The user stopped talking. */
  speechEnd: number;
  /** The final text was delivered. */
  textReady: number;
  /** The photo reached the server: estimated as the answer's arrival minus the server's own `sure_ms`. */
  uploaded?: number;
  /** The answer arrived. */
  answer?: number;
  /** The answer started to be heard. */
  audio?: number;
};

/** One line per turn; "-" for a stage that the turn did not have. */
export function turnSummary(times: TurnTimes): string {
  let last = times.speechEnd;
  const stage = (at: number | undefined) => {
    if (at === undefined) return '-';
    const took = Math.max(0, Math.round(at - last));
    last = Math.max(last, at);
    return `+${took}`;
  };
  const parts = [
    'konuşma-sonu=0',
    `metin=${stage(times.textReady)}`,
    `yükleme=${stage(times.uploaded)}`,
    `model=${stage(times.answer)}`,
    `ses=${stage(times.audio)}`,
  ];
  return `[süre] ${parts.join(' ')} toplam=${Math.round(last - times.speechEnd)} ms`;
}

/**
 * Says one short status when the answer is not there `WAIT_NOTICE_MS` after the end of speech.
 * The answer's own speech cuts it off, so call `end` right before speaking.
 */
export function createWaitNotice(say: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let said = false;
  return {
    start(speechEnd: number): void {
      clearTimeout(timer);
      said = false;
      timer = setTimeout(
        () => {
          said = true;
          say();
        },
        Math.max(0, speechEnd + WAIT_NOTICE_MS - Date.now()),
      );
    },
    /** True when the status was said and may still be playing. */
    end(): boolean {
      clearTimeout(timer);
      const was = said;
      said = false;
      return was;
    },
  };
}
