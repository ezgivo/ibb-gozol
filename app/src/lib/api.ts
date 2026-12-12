// All backend calls go through here. No React Native imports: tested with Node.
import { API_URL } from './config.ts';
import type { IettData } from './iett/chat.ts';
import type { SpeechUse } from './speaker.ts';

const TIMEOUT_MS = 25_000;

/** The server could not be reached, or did not answer in time. */
export class NetworkError extends Error {}

/** The server answered with an error; `message` is its Turkish `mesaj`. */
export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    let response: Response;
    try {
      response = await fetch(`${API_URL}${path}`, { ...init, signal: controller.signal });
    } catch {
      throw new NetworkError('Sunucuya ulaşılamadı.');
    }
    const body = await response.json().catch(() => null);
    if (!response.ok || body === null) {
      // A timeout can also hit while the body is being read.
      if (controller.signal.aborted) throw new NetworkError('Sunucu zamanında yanıt vermedi.');
      const message = typeof body?.mesaj === 'string' ? body.mesaj : 'Sunucu yanıt veremedi. Lütfen tekrar dene.';
      throw new ApiError(message, response.status);
    }
    return body as T;
  } finally {
    clearTimeout(timer);
  }
}

/** Natural voice (mp3) for `metin`. Throws when the server cannot produce it; `signal` cancels. */
export async function tts(metin: string, signal: AbortSignal, kullanim?: SpeechUse): Promise<ArrayBuffer> {
  const response = await fetch(`${API_URL}/tts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ metin, kullanim }),
    signal,
  });
  if (!response.ok) throw new ApiError('Ses alınamadı.', response.status);
  return response.arrayBuffer();
}

export type Oneri = 'yok' | 'sikayet' | 'ibb_ara';

export type AssistResponse = {
  session_id: string;
  metin: string;
  devam_sorusu: string;
  oneri: Oneri;
  kritik_mi: boolean;
  guven: 'yuksek' | 'dusuk';
  model: string;
  sure_ms: number;
  mock: boolean;
  /** Read from a stop sign by the model; checked against the device index before use. */
  durak_kodu?: string | null;
};

function imageForm(image: Blob): FormData {
  const form = new FormData();
  form.append('image', image);
  return form;
}

/** Location and vision profile are optional: the assistant answers without them too. */
function assistForm(image: Blob, konum: Konum | null, profil: readonly string[]): FormData {
  const form = imageForm(image);
  if (konum) form.append('konum', JSON.stringify(konum));
  if (profil.length) form.append('profil', profil.join(','));
  return form;
}

export function assistStart(
  image: Blob,
  konum: Konum | null = null,
  profil: readonly string[] = [],
): Promise<AssistResponse> {
  return request('/assist/start', { method: 'POST', body: assistForm(image, konum, profil) });
}

export function assistAsk(
  sessionId: string,
  image: Blob,
  soru: string,
  konum: Konum | null = null,
  profil: readonly string[] = [],
  iett?: IettData,
): Promise<AssistResponse> {
  const form = assistForm(image, konum, profil);
  form.append('soru', soru.slice(0, 1000));
  if (iett) form.append('iett', JSON.stringify(iett));
  return request(`/assist/${encodeURIComponent(sessionId)}/ask`, { method: 'POST', body: form });
}

export type Konum = { lat: number; lng: number; dogruluk_m: number | null; adres: string | null };

export type ComplaintDraft = {
  baslik: string;
  kategori: string;
  ozet: string;
  aciklama: string;
  onerilen_ekip: string;
  kare_idleri: number[];
};

function postJson<T>(path: string, body: unknown): Promise<T> {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export function complaintDraft(sessionId: string): Promise<ComplaintDraft> {
  return postJson('/complaints/draft', { session_id: sessionId });
}

export function complaintCreate(
  sessionId: string,
  draft: ComplaintDraft,
  konum: Konum | null,
  cihazId: string,
): Promise<{ id: number; mesaj: string }> {
  return postJson('/complaints', { ...draft, session_id: sessionId, konum, cihaz_id: cihazId });
}

export type MyComplaint = {
  id: number;
  baslik: string;
  durum: 'bekliyor' | 'onaylandi' | 'reddedildi';
  ekip: string;
  updated_at: string;
};

export function complaintsMine(cihazId: string): Promise<MyComplaint[]> {
  return request(`/complaints/mine?cihaz_id=${encodeURIComponent(cihazId)}`);
}

export type CallStatus = { id: string; durum: 'bekliyor' | 'baglandi' | 'bitti'; gorevli: string | null };

export type CallCreated = { id: string; room: string; token: string; livekit_url: string; mock: boolean };

export function callCreate(konum: Konum | null, sessionId: string | null): Promise<CallCreated> {
  return postJson('/calls', { konum, session_id: sessionId });
}

export function callStatus(id: string): Promise<CallStatus> {
  return request(`/calls/${encodeURIComponent(id)}`);
}

export function callLocation(id: string, konum: Konum): Promise<CallStatus> {
  return postJson(`/calls/${encodeURIComponent(id)}/location`, konum);
}

export function callEnd(id: string): Promise<CallStatus> {
  return request(`/calls/${encodeURIComponent(id)}/end`, { method: 'POST' });
}

export type Durak = { kod: string; ad: string; yon: string; mesafe_m: number };

/** `yaklasik`: computed from the bus positions, not an official estimate. */
export type Varis = { hat: string; dakika: number; yon: string; yaklasik?: boolean };

export type Arrivals = {
  durak: string;
  varislar: Varis[];
  uyarilar: string[];
  /** The whole answer as one Turkish sentence, for speaking. */
  cumle: string;
  eksik: boolean;
};

type RoutePlace = { ad: string; lat: number; lng: number };

/** `kaynak` is for reviewing the texts; it is never shown or read. */
export type RouteStop = RoutePlace & { betimleme: string; bilgi: string; kaynak: string };

export type TourRoute = {
  id: string;
  ad: string;
  ozet: string;
  tur: 'gezi';
  bulusma: RoutePlace;
  duraklar: RouteStop[];
};

export type AccessibleRoute = {
  id: string;
  ad: string;
  ozet: string;
  tur: 'engelsiz';
  baslangic: RoutePlace;
  varis: RoutePlace;
  /** false: `notlar` and walking time are never shown or read. */
  dogrulandi: boolean;
  yuruyus_dk: number | null;
  notlar: string[];
};

export type Route = TourRoute | AccessibleRoute;

export function routes(): Promise<Route[]> {
  return request('/routes');
}
