// The narration of a tour (G41): which part is read and what the buttons do. No location, no compass.
// No React Native imports: tested with Node.
import type { RouteStop } from './api.ts';
import type { SpeechUse } from './speaker.ts';

/** Read one after the other; "Devam" starts again at the part that was stopped. */
export const stopParts = ({ ad, betimleme, bilgi }: RouteStop): string[] => [`${ad}. ${betimleme}`, bilgi];

export type TourPhase = 'idle' | 'playing' | 'paused';
export type TourState = { phase: TourPhase; index: number };

export type TourDeps = {
  /** Resolves when the speech ends or is stopped. */
  say: (text: string, options: { use: SpeechUse; cut: boolean }) => Promise<void>;
  prefetch: (text: string, use: SpeechUse) => void;
  /** Silences what is being read. */
  halt: () => void;
  /** The main button changed its name: wait for VoiceOver to start reading it. */
  settle: () => Promise<void>;
  onChange: (state: TourState) => void;
};

// Historical tour narration is read at 1.0 (G38).
const USE: SpeechUse = 'tur';

export function createTourPlayer(stops: RouteStop[], deps: TourDeps) {
  const parts = stops.map(stopParts);
  let phase: TourPhase = 'idle';
  let index = 0;
  let part = 0;
  // Bumped whenever the reading stops or jumps; older loops see it and end.
  let run = 0;

  const set = (next: TourPhase) => {
    phase = next;
    deps.onChange({ phase, index });
  };

  const halt = () => {
    run++;
    deps.halt();
  };

  /** Reads from the given part of a stop to the end of the tour. */
  async function read(from: number, fromPart: number): Promise<void> {
    const swapped = phase !== 'playing';
    halt();
    const mine = run;
    index = from;
    part = fromPart;
    set('playing');
    if (swapped) {
      await deps.settle();
      if (mine !== run) return;
    }
    let cut = true;
    while (index < parts.length) {
      const spoken = deps.say(parts[index][part], { use: USE, cut });
      const next = parts[index][part + 1] ?? parts[index + 1]?.[0];
      if (next) deps.prefetch(next, USE);
      await spoken;
      if (mine !== run) return;
      cut = false;
      if (++part >= parts[index].length) {
        part = 0;
        index++;
        if (index < parts.length) set('playing');
      }
    }
    index = 0;
    set('idle');
  }

  /** Chooses a stop and says its name; reading starts only with "Sesli Dinle". */
  function select(next: number): void {
    halt();
    index = next;
    part = 0;
    set('idle');
    deps.say(stops[index].ad, { use: USE, cut: true });
  }

  return {
    /** "Sesli Dinle", or "Devam" after "Durdur". */
    play: () => read(index, part),
    pause: () => {
      if (phase !== 'playing') return;
      halt();
      set('paused');
    },
    repeat: () => read(index, 0),
    previous: () => select(Math.max(0, index - 1)),
    next: () => select(Math.min(parts.length - 1, index + 1)),
    /** The screen is gone. */
    dispose: halt,
  };
}
