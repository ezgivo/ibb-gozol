// "Neredeyim?" and "Şikayetlerim", used by their screens and by the assistant chat.
import { complaintsMine, iettNearby, type Durak } from './api';
import { statusSummary } from './complaint-status';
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
  let stops: Durak[] | null = null;
  try {
    stops = await iettNearby(konum.lat, konum.lng);
  } catch {
    // The address is still worth saying.
  }
  return { text: whereSentence(konum.adres, stops), denied: false };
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
