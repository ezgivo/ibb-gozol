// Pure helpers for what the user says and what goes wrong. Tested with Node.
import { ApiError, NetworkError, type Oneri } from './api.ts';
import { IettError } from './iett/soap.ts';

export type Intent = 'complaint' | 'call' | 'explore' | 'iett' | 'routes' | 'tours' | 'where' | 'status' | 'end';

/** Turkish lower case without punctuation; "İBB'yi" becomes "ibbyi". */
export function normalize(text: string): string {
  return text
    .replace(/I/g, 'ı')
    .replace(/İ/g, 'i')
    .toLowerCase()
    .replace(/â/g, 'a')
    .replace(/['’]/g, '')
    .replace(/[^a-zçğıöşü0-9]+/g, ' ')
    .trim();
}

const NO = /(^| )(hayır|vazgeç|vazgeçtim|iptal|istemiyorum|olmaz|gerek yok)( |$)/;
const YES = /(^| )(evet|tamam|olur|onaylıyorum|onayla|gönder|isterim|tabii|tabi)( |$)/;

/** A short answer to a yes/no question, or null when it is something else. */
export function yesNo(text: string): 'yes' | 'no' | null {
  const said = normalize(text);
  // Long sentences are new questions, not answers.
  if (said.split(' ').length > 4) return null;
  if (NO.test(said)) return 'no';
  return YES.test(said) ? 'yes' : null;
}

const COMPLAINT = /(^| )şikayet (etmek istiyorum|etmeyi istiyorum|edelim|et$|oluştur( |$)|oluşturalım)/;
const CALL = /(^| )([iı]bb|[iı] b b) ?(yi )?(ara|arayın|arayalım|arar mısın|aramak istiyorum)( |$)/;
const EXPLORE = /^keşfeti? ?(aç)?$/;
// Screens of Keşfet, only as a command on their own.
const IETT = /^(iett( canlı(yı)?)?|canlı iett)( ekranını)?( aç| göster)?$/;
const ROUTES = /^engelsiz (rota|rotayı|rotalar|rotaları|rotalarını)( aç| göster)?$/;
const TOURS = /^((betimlemeli|sesli) )?(şehir|gezi) (turu|turunu|turları|turlarını|rotaları|rotalarını)( aç| göster)?$/;
// Only on its own: "bu binada neredeyim" is a question about the camera view.
const WHERE = /^((peki|ben|şu an|şu anda|şimdi) )*neredeyim( (ben|şu an|şu anda|şimdi))?$/;
const STATUS = /(^| )şikayet(im|ime|imin|lerim|lerime|lerimin) (ne oldu|ne durumda|durumu)( |$)|^şikayet(im|lerim)$/;
const END = /^(tamam )?(çok )?(bitti|bitir|kapat|teşekkürler|teşekkür ederim)( teşekkürler)?$/;

/** What the app can do by itself, without asking the AI. */
export function localIntent(text: string, oneri: Oneri | null): Intent | null {
  const said = normalize(text);
  if (COMPLAINT.test(said)) return 'complaint';
  if (CALL.test(said)) return 'call';
  if (END.test(said)) return 'end';
  if (EXPLORE.test(said)) return 'explore';
  if (IETT.test(said)) return 'iett';
  if (ROUTES.test(said)) return 'routes';
  if (TOURS.test(said)) return 'tours';
  if (WHERE.test(said)) return 'where';
  if (STATUS.test(said)) return 'status';
  if (yesNo(text) === 'yes') {
    if (oneri === 'sikayet') return 'complaint';
    if (oneri === 'ibb_ara') return 'call';
  }
  return null;
}

const BUS = /(^| )(otobüs|durak|durağ|metrobüs)/;
const ARRIVES = /(^| )(ne zaman|kaçta|kaç dakika(ya|da)?( sonra)?) (gel|geç)/;
const LETTERED = /^(\d{1,3}[a-zçğıöşü]{1,3}|[a-zçğıİ]{1,3}-?\d{1,3}[a-z]?)$/i;

/**
 * A question about buses or stops, with the line when one is named; null for everything else.
 * `question` is what the assistant asked last: "evet" to its bus offer is a bus question too.
 */
export function busQuestion(
  text: string,
  isLine: (hat: string) => boolean,
  question = '',
): { hat: string | null } | null {
  if (yesNo(text) === 'yes' && BUS.test(normalize(question))) return { hat: null };
  const said = normalize(text);
  const arrives = ARRIVES.test(said);
  const asks = arrives || BUS.test(said);
  const words = text.split(/[^0-9a-zçğıöşüÇĞİÖŞÜ-]+/i).filter(Boolean);
  // "500 T" is heard as two words.
  const codes = words.map((word, i) => {
    const next = words[i + 1] ?? '';
    if (asks && /^\d{1,3}$/.test(word) && /^[a-zçğıöşü]$/i.test(next)) return word + next;
    // A bare number is a line only where it cannot be a clock direction or a count.
    if (/^\d{1,3}$/.test(word)) return arrives || /^(numara|nolu|no$|hat|otobüs)/i.test(next) ? word : '';
    return LETTERED.test(word) ? word : '';
  });
  const code = (word: string) => word.replace(/i/g, 'İ').toUpperCase();
  const found = codes.filter(Boolean).map(code);
  // Without bus words only a real line code with letters counts ("500T?").
  const hat = found.find(isLine) ?? (asks ? found.find((c) => /\D/.test(c)) : undefined) ?? null;
  return asks || hat ? { hat } : null;
}

// The answer depends on where the user is now: a nearby stop, a street, the start of a route.
const POSITION = /neredey|burası neresi|hangi (sokak|sokağ|cadde|mahalle|semt|ilçe|durak|durağ)|en yakın|yakın(ım)?da|buradan|nasıl gid|yol tarifi|(^| )rota/;

export function needsPosition(text: string): boolean {
  return POSITION.test(normalize(text));
}

export type TurnPlan =
  /** Answered on the phone and spoken in the chat. */
  | { kind: 'reply'; intent: 'where' | 'status' }
  /** Opens a screen or closes this one. */
  | { kind: 'act'; intent: Exclude<Intent, 'where' | 'status'> }
  /** A new photo and a question to the AI. */
  | { kind: 'turn'; bus: { hat: string | null } | null; position: boolean };

/** What to do with what the user said; only `turn` takes a photo and calls the model. */
export function planTurn(
  text: string,
  {
    oneri,
    question,
    hasSession,
    isLine,
  }: { oneri: Oneri | null; question: string; hasSession: boolean; isLine: (hat: string) => boolean },
): TurnPlan {
  const bus = busQuestion(text, isLine, question);
  // "Evet" to the bus offer must not open the complaint or the call suggested with it.
  const intent = bus && yesNo(text) === 'yes' ? null : localIntent(text, oneri);
  if (intent === 'where' || intent === 'status') return { kind: 'reply', intent };
  // A complaint is made from what was described, so it needs a session.
  if (intent && (intent !== 'complaint' || hasSession)) return { kind: 'act', intent };
  return { kind: 'turn', bus, position: bus !== null || needsPosition(text) };
}

export function errorMessage(err: unknown): string {
  if (err instanceof IettError) return err.message;
  if (err instanceof NetworkError) {
    return 'Sunucuya ulaşamadım. İnternet bağlantını kontrol edip tekrar dene.';
  }
  if (err instanceof ApiError) return err.message;
  return 'Bir şeyler ters gitti. Lütfen tekrar dene.';
}
