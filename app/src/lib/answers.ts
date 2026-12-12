// "Neredeyim?" and "Şikayetlerim", used by their screens and by the assistant chat.
import { complaintsMine } from './api';
import { statusSummary } from './complaint-status';
import { iett } from './iett';
import { errorMessage } from './intent';
import { readLocation } from './location';
import { getDeviceId } from './storage';
import { whereLabel, whereSentence } from './where';

const GEOCODE_MS = 4000;
export const WHERE_DENIED = 'Konum izni kapalı. Yerini söylemem için ayarlardan konum iznini aç.';
const NO_LOCATION = 'Konumunu alamadım. Birazdan tekrar dene.';

/** Never throws. */
export async function whereAnswer({ ask = true } = {}): Promise<{ text: string; denied: boolean }> {
  const { konum, denied } = await readLocation({ ask, geocodeMs: GEOCODE_MS, label: whereLabel });
  if (!konum) return { text: denied ? WHERE_DENIED : NO_LOCATION, denied };
  // Stops come from the index on the phone: no network needed.
  return { text: whereSentence(konum.adres, iett.nearby(konum.lat, konum.lng)), denied: false };
}

export async function myComplaints() {
  return complaintsMine(await getDeviceId());
}

/** Never throws. */
export async function complaintsAnswer(): Promise<string> {
  try {
    return statusSummary(await myComplaints());
  } catch (error) {
    return errorMessage(error);
  }
}
