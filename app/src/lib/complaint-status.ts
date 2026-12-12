// Texts of "Şikayetlerim" (G31). No React Native imports: tested with Node.
import type { MyComplaint } from './api.ts';

export const NO_COMPLAINTS = 'Henüz gönderdiğin bir şikayet yok.';
const SPOKEN = 3;

export function statusSentence({ id, durum, ekip }: MyComplaint): string {
  const start = `${id} numaralı şikayetin`;
  if (durum === 'onaylandi') return `${start} onaylandı, ${ekip} ekibine iletildi.`;
  if (durum === 'reddedildi') return `${start} reddedildi.`;
  return `${start} inceleme bekliyor.`;
}

/** What is read aloud: the latest changes first, at most three. */
export function statusSummary(complaints: MyComplaint[]): string {
  if (!complaints.length) return NO_COMPLAINTS;
  const sentences = complaints.slice(0, SPOKEN).map(statusSentence);
  if (complaints.length > SPOKEN) sentences.push(`Toplam ${complaints.length} şikayetin var.`);
  return sentences.join(' ');
}
