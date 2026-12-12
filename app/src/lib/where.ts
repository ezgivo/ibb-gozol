// Texts of "Neredeyim?" (G30). No React Native imports: tested with Node.
import type { Durak } from './api.ts';

const NEAR_STOP_M = 300;

type Address = {
  street?: string | null;
  district?: string | null;
  subregion?: string | null;
  city?: string | null;
  region?: string | null;
};

/** "Moda Caddesi, Caferağa Mahallesi, Kadıköy", or null when nothing is known. */
export function whereLabel(address: Address | undefined): string | null {
  if (!address) return null;
  const { street, district, subregion, city, region } = address;
  const mahalle = district && `${district.replace(/\s+(mahallesi|mah\.?|mh\.?)$/i, '')} Mahallesi`;
  // The province is not the district ("ilçe").
  const ilce = [subregion, city].find((name) => name && name !== region) ?? city ?? region;
  return [...new Set([street, mahalle, ilce].filter(Boolean))].join(', ') || null;
}

/** İETT writes stop names in capitals: "FABRİKALAR" is read as "Fabrikalar". */
export function stopName(name: string): string {
  if (/[a-zçğıöşü]/.test(name)) return name;
  const lower = name.replace(/I/g, 'ı').replace(/İ/g, 'i').toLowerCase();
  return lower.replace(/(^|[\s(./-])([a-zçğıöşü])/g, (_, before: string, letter: string) =>
    before + (letter === 'i' ? 'İ' : letter.toUpperCase()),
  );
}

/** `stops` come nearest first. */
export function stopSentence(stops: Durak[]): string {
  const stop = stops[0];
  if (!stop || stop.mesafe_m > NEAR_STOP_M) return `${NEAR_STOP_M} metre içinde durak yok.`;
  return `En yakın durak ${stopName(stop.ad)}, ${stop.mesafe_m} metre.`;
}

/** `stops` is null when İETT could not be asked. */
export function whereSentence(adres: string | null, stops: Durak[] | null): string {
  const place = adres ? `${adres}.` : 'Adresini bulamadım.';
  return `${place} ${stops ? stopSentence(stops) : 'Durak bilgisini alamadım.'}`;
}
