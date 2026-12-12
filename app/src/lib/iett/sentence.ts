// Turkish sentences, same wording as backend/iett.py. Tested with Node.

export const NO_BUS = 'Şu an yaklaşan otobüs görünmüyor.';
const CANCEL_PAST_MS = 30 * 60_000; // Older cancelled departures are not mentioned.
const ISTANBUL_MS = 3 * 3_600_000; // Turkey has no daylight saving time.

export type Announcement = { HATKODU?: string; TIP?: string; MESAJ?: string };

// The genitive suffix follows how the line is read: "29C'nin", "12'nin", "3'ün".
const ONES: Record<string, string> = { 1: 'in', 2: 'nin', 3: 'ün', 4: 'ün', 5: 'in', 6: 'nın', 7: 'nin', 8: 'in', 9: 'un' };
const TENS: Record<string, string> = { 1: 'un', 2: 'nin', 3: 'un', 4: 'ın', 5: 'nin', 6: 'ın', 7: 'in', 8: 'in', 9: 'ın' };
const LETTERS: Record<string, string> = { A: 'nın', O: 'nun', U: 'nun', Ö: 'nün', Ü: 'nün' };

export function genitive(hat: string): string {
  const last = hat.slice(-1);
  if (!/\d/.test(last)) return `${hat}'${LETTERS[last] ?? 'nin'}`;
  if (last !== '0') return `${hat}'${ONES[last]}`;
  return `${hat}'${TENS[hat.slice(-2, -1)] ?? 'ün'}`; // 00: "yüz'ün"
}

export function lineCode(hat: string): string {
  return hat.trim().replace(/i/g, 'İ').toUpperCase();
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Departure times in cancellation notices that are still ahead (or just past), as "16.58". */
export function cancelledTimes(messages: string[], now: number): string[] {
  const local = new Date(now + ISTANBUL_MS);
  const current = local.getTime();
  const times = new Set<number>();
  for (const message of messages) {
    const match = /Saat (\d{1,2}):(\d{2})/.exec(message);
    if (!match) continue;
    let when = new Date(current).setUTCHours(Number(match[1]) % 24, Number(match[2]) % 60, 0, 0);
    if (when - current < -12 * 3_600_000) when += 24 * 3_600_000; // A trip after midnight.
    if (when >= current - CANCEL_PAST_MS) times.add(when);
  }
  return [...times]
    .sort((a, b) => a - b)
    .map((t) => `${pad(new Date(t).getUTCHours())}.${pad(new Date(t).getUTCMinutes())}`);
}

/** Short sentences from one line's "Sefer" (cancelled trip) and "Günlük" (detour) announcements. */
export function lineAlerts(hat: string, items: Announcement[], now: number): string[] {
  const mine = items.filter((a) => (a.HATKODU ?? '').trim() === hat);
  const sentences: string[] = [];
  const times = cancelledTimes(
    mine.filter((a) => a.TIP === 'Sefer').map((a) => a.MESAJ ?? ''),
    now,
  ).slice(0, 3);
  if (times.length) {
    const joined = times.length === 1 ? times[0] : `${times.slice(0, -1).join(', ')} ve ${times.at(-1)}`;
    sentences.push(`${genitive(hat)} ${joined} ${times.length === 1 ? 'seferi' : 'seferleri'} iptal.`);
  }
  const daily = mine.filter((a) => a.TIP === 'Günlük').map((a) => a.MESAJ ?? '');
  if (daily.length) {
    const detour = daily.some((m) => m.includes('KAPALI') || m.includes('GÜZERGAH DI'));
    sentences.push(`${hat} hattında ${detour ? 'güzergâh değişikliği' : 'günlük duyuru'} var.`);
  }
  return sentences;
}

/** "500T yaklaşık 4 dakika, 29C yaklaşık 9 dakika sonra geliyor. 29C'nin 15.20 seferi iptal." */
export function arrivalsSentence(
  varislar: { hat: string; dakika: number; yaklasik: boolean }[],
  uyarilar: string[],
): string {
  const soonest = new Map<string, string>(); // `varislar` is sorted: the first of a line is its soonest.
  for (const { hat, dakika, yaklasik } of varislar) {
    if (!soonest.has(hat)) soonest.set(hat, `${hat} ${yaklasik ? 'yaklaşık ' : ''}${dakika} dakika`);
  }
  const first = soonest.size ? `${[...soonest.values()].join(', ')} sonra geliyor.` : NO_BUS;
  return [first, ...uyarilar].join(' ');
}
