// Pure text builders for the complaint screen. Tested with Node.

export const NO_LOCATION_MESSAGE = 'Konum izni kapalı, şikayet konumsuz gönderilecek.';

/** What is read aloud before sending: the summary, what gets attached, and the question. */
export function confirmSentence(ozet: string, hasLocation: boolean): string {
  const summary = ozet.trim();
  const ended = /[.!?…]$/.test(summary) ? summary : `${summary}.`;
  const attached = hasLocation ? 'Fotoğraf ve konumunu da ekleyeceğim.' : 'Fotoğraf da ekleyeceğim.';
  return `${ended} ${attached} Onaylıyor musun?`;
}

type Address = { district?: string | null; street?: string | null; subregion?: string | null; city?: string | null };

/** Short place name such as "Caferağa, Kadıköy", or null when nothing is known. */
export function placeLabel(address: Address | undefined): string | null {
  const parts = [address?.district || address?.street, address?.subregion || address?.city].filter(Boolean);
  return [...new Set(parts)].join(', ') || null;
}

/** Fuller place name for the assistant, such as "Moda Caddesi, Caferağa, Kadıköy, İstanbul". */
export function fullPlaceLabel(address: Address | undefined): string | null {
  const parts = [address?.street, address?.district, address?.subregion, address?.city].filter(Boolean);
  return [...new Set(parts)].join(', ') || null;
}
