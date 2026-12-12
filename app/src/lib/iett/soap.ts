// İETT's keyless SOAP 1.1 services (K18), called from the phone (K19). Same parsing as backend/iett.py.
// React Native has no DOMParser and no new deps are allowed, so the few fields are read with regexes.
// No React Native imports: tested with Node.

const BASE_URL = 'https://api.ibb.gov.tr/iett/';
const NS = 'http://tempuri.org/';
export const DURAK = 'UlasimAnaVeri/HatDurakGuzergah.asmx';
export const DETAY = 'ibb/ibb.asmx';
export const FILO = 'FiloDurum/SeferGerceklesme.asmx';
export const DUYURU = 'UlasimDinamikVeri/Duyurular.asmx';
export const TIMEOUT_MS = 8000;

/** The one sentence that is spoken for every İETT failure. */
export const UNREACHABLE = 'İETT verisine şu an ulaşılamıyor.';

export type IettErrorKind = 'timeout' | 'network' | 'iett' | 'limit';

/** `kind` tells the failures apart; `message` is always the sentence for speech. */
export class IettError extends Error {
  kind: IettErrorKind;

  constructor(kind: IettErrorKind) {
    super(UNREACHABLE);
    this.kind = kind;
  }
}

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export type SoapOptions = { fetch?: Fetch; timeoutMs?: number };

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function unescapeXml(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, code: string) => {
    if (code[0] !== '#') return ENTITIES[code];
    return String.fromCodePoint(code[1] === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1)));
  });
}

const escapeXml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** One SOAP call; returns the raw inside of `<method>Result`. */
export async function soap(
  path: string,
  method: string,
  params: Record<string, string> = {},
  { fetch: send = fetch, timeoutMs = TIMEOUT_MS }: SoapOptions = {},
): Promise<string> {
  const body = Object.entries(params)
    .map(([key, value]) => `<${key}>${escapeXml(value)}</${key}>`)
    .join('');
  const envelope =
    '<?xml version="1.0" encoding="utf-8"?>' +
    '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>' +
    `<${method} xmlns="${NS}">${body}</${method}></soap:Body></soap:Envelope>`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  let xml: string;
  try {
    response = await send(BASE_URL + path, {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: `"${NS}${method}"` },
      body: envelope,
      signal: controller.signal,
    });
    xml = await response.text();
  } catch {
    throw new IettError(controller.signal.aborted ? 'timeout' : 'network');
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) throw new IettError('iett');
  const result = new RegExp(`<${method}Result(?:\\s[^>]*)?(?:/>|>([\\s\\S]*?)</${method}Result>)`).exec(xml);
  if (!result) throw new IettError('iett');
  return result[1] ?? '';
}

/** The `*_json` methods put a JSON array, XML-escaped, inside the result. */
export async function soapJson<T>(
  path: string,
  method: string,
  params: Record<string, string> = {},
  options: SoapOptions = {},
): Promise<T[]> {
  const text = unescapeXml(await soap(path, method, params, options));
  try {
    const rows: unknown = JSON.parse(text || '[]');
    if (Array.isArray(rows)) return rows as T[];
  } catch {
    // Reported below.
  }
  throw new IettError('iett');
}

/** The `<Table>` rows of a dataset result (DurakDetay_GYY). */
export function tableRows(result: string): Record<string, string>[] {
  return [...result.matchAll(/<Table(?:\s[^>]*)?>([\s\S]*?)<\/Table>/g)].map(([, row]) =>
    Object.fromEntries([...row.matchAll(/<(\w+)>([^<]*)<\/\1>/g)].map(([, key, value]) => [key, unescapeXml(value)])),
  );
}

export type StopRow = { SDURAKKODU: number | string; SDURAKADI?: string; SYON?: string; KOORDINAT?: string };
