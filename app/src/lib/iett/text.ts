// Texts of the İETT Canlı screen (G28). No React Native imports: tested with Node.
import type { Arrivals, Durak, Varis } from '../api.ts';

export const NO_STOP_MESSAGE = '500 metre içinde durak bulamadım.';
export const NO_BUS_MESSAGE = 'Şu an yaklaşan otobüs görünmüyor.';

/** "500T · 4 dk" */
export function rowText({ hat, dakika, yaklasik }: Varis): string {
  return `${hat} · ${yaklasik ? 'yaklaşık ' : ''}${dakika} dk`;
}

/** What VoiceOver reads for a row: "dk" would be spelled out. */
export function rowLabel({ hat, dakika, yaklasik }: Varis): string {
  return `${hat}, ${yaklasik ? 'yaklaşık ' : ''}${dakika} dakika sonra`;
}

/** "FABRİKALAR · MASLAK yönü · 80 m" */
export function stopText({ ad, yon, mesafe_m }: Durak): string {
  return [ad, yon && `${yon} yönü`, `${mesafe_m} m`].filter(Boolean).join(' · ');
}

export function stopLabel({ ad, yon, mesafe_m }: Durak): string {
  return [`${ad} durağı`, yon && `${yon} yönü`, `${mesafe_m} metre`].filter(Boolean).join(', ');
}

function soonest(arrivals: Varis[]): Map<string, number> {
  const lines = new Map<string, number>();
  for (const { hat, dakika } of arrivals) lines.set(hat, Math.min(dakika, lines.get(hat) ?? dakika));
  return lines;
}

/** What is new since `heard`: changed or new lines and new warnings. Null when there is nothing to say. */
export function changes(heard: Arrivals | null, next: Arrivals): string | null {
  if (!heard) return next.cumle;
  const before = soonest(heard.varislar);
  const after = soonest(next.varislar);
  const lines = [...after]
    .filter(([hat, minutes]) => before.get(hat) !== minutes)
    .map(([hat, minutes]) => {
      const rough = next.varislar.some((a) => a.hat === hat && a.yaklasik);
      return `${hat} ${rough ? 'yaklaşık ' : ''}${minutes} dakika`;
    });
  const parts: string[] = [];
  if (lines.length) parts.push(`${lines.join(', ')} sonra geliyor.`);
  else if (!after.size && before.size) parts.push(NO_BUS_MESSAGE);
  parts.push(...next.uyarilar.filter((warning) => !heard.uyarilar.includes(warning)));
  return parts.join(' ') || null;
}
