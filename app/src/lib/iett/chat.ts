// İETT data for the bus questions of Yardım İste (G37): the phone fetches it, the assistant only words it.
// No React Native imports: tested with Node.
import type { Durak } from '../api.ts';
import { normalize } from '../intent.ts';
import { withTimeout } from '../timeout.ts';
import { stopName } from '../where.ts';
import type { Arrival, createIettClient } from './client.ts';
import { arrivalsSentence } from './sentence.ts';
import { UNREACHABLE } from './soap.ts';
import { NO_STOP_MESSAGE } from './text.ts';

const FETCH_MS = 12_000; // The user is waiting for the answer.
export const NO_LOCATION_FOR_BUS = 'Konumunu alamadığım için durağı bulamadım.';

export type ChatClient = Pick<ReturnType<typeof createIettClient>, 'nearby' | 'stop' | 'arrivals'>;
/** A stop read from a sign has no distance. */
export type ChatStop = { kod: string; ad: string; yon: string; mesafe_m?: number };

/** The `iett` field of /assist ask. */
export type IettData = { durak?: ChatStop; varislar: Arrival[]; uyarilar: string[]; hata?: string };

export type BusResult = { data: IettData } | { ask: string; options: ChatStop[] };

type Question = {
  konum: { lat: number; lng: number } | null;
  hat: string | null;
  /** The user's words: they may already name the direction. */
  said: string;
  /** A stop that is already known: read from a sign, or chosen by direction. */
  durak?: ChatStop;
  timeoutMs?: number;
};

/** A stop code the model read from a sign counts only when the device index knows it. */
export function signStop(client: ChatClient, kod: string | null | undefined): ChatStop | null {
  const stop = kod ? client.stop(kod) : undefined;
  return stop ? { kod: stop.kod, ad: stop.ad, yon: stop.yon } : null;
}

/** Without Turkish letters: İETT writes "BOGAZKÖY", the recognizer hears "Boğazköy". */
function plain(text: string): string {
  return normalize(text).replace(/[çğıöşü]/g, (letter) => 'cgiosu'['çğıöşü'.indexOf(letter)]);
}

/** The one stop whose direction the user named, or null. */
export function pickDirection(said: string, options: ChatStop[]): ChatStop | null {
  const words = ` ${plain(said)}`;
  for (const name of [(yon: string) => yon, (yon: string) => yon.split(' ')[0]]) {
    const found = options.filter(({ yon }) => {
      const wanted = name(plain(yon));
      return wanted.length >= 3 && words.includes(` ${wanted}`);
    });
    if (found.length === 1) return found[0];
  }
  return null;
}

/** "Kadıköy mü" */
function asked(yon: string): string {
  const name = stopName(yon);
  const vowel = name.toLocaleLowerCase('tr').match(/[aeıioöuü]/g)?.at(-1) ?? 'i';
  const particle = 'aı'.includes(vowel) ? 'mı' : 'ou'.includes(vowel) ? 'mu' : 'öü'.includes(vowel) ? 'mü' : 'mi';
  return `${name} ${particle}`;
}

/** The structured data of one bus question, or the question that must be asked first. Never throws. */
export async function busData(
  client: ChatClient,
  { konum, hat, said, durak, timeoutMs = FETCH_MS }: Question,
): Promise<BusResult> {
  const fail = (hata: string, stop?: ChatStop) => ({ data: { durak: stop, varislar: [], uyarilar: [], hata } });
  const serves = (kod: string) => !hat || client.stop(kod)?.hatlar.includes(hat) === true;

  let stop = durak;
  if (!stop) {
    if (!konum) return fail(NO_LOCATION_FOR_BUS);
    const stops: Durak[] = client.nearby(konum.lat, konum.lng);
    if (!stops.length) return fail(NO_STOP_MESSAGE);
    const serving = stops.filter(({ kod }) => serves(kod));
    const first = serving[0] ?? stops[0];
    // Same name, other direction: the other side of the road. Never guess which.
    const twins = serving.filter(
      (s, i) => plain(s.ad) === plain(first.ad) && s.yon && serving.findIndex((o) => o.yon === s.yon) === i,
    );
    if (twins.length > 1) {
      const chosen = pickDirection(said, twins);
      if (!chosen) return { ask: `Hangi yön: ${twins.map((s) => asked(s.yon)).join(', ')}?`, options: twins };
      stop = chosen;
    } else {
      stop = first;
    }
  }

  if (!serves(stop.kod)) return fail(`${hat} hattı bu duraktan geçmiyor.`, stop);
  try {
    const found = await withTimeout(client.arrivals(stop.kod, hat ?? undefined), timeoutMs, UNREACHABLE);
    if (!found) return fail(UNREACHABLE, stop);
    return { data: { durak: stop, varislar: found.varislar, uyarilar: found.uyarilar } };
  } catch {
    // Timeout or IettError: the same short sentence, never a time.
    return fail(UNREACHABLE, stop);
  }
}

/** The answer without the assistant: no session yet, or a stop read from a sign. */
export function busSentence({ durak, varislar, uyarilar, hata }: IettData): string {
  if (hata) return hata;
  const where = durak ? `${stopName(durak.ad)} durağı. ` : '';
  return where + arrivalsSentence(varislar, uyarilar);
}
