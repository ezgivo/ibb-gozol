// Pure helpers for what the user says and what goes wrong. Tested with Node.
import { ApiError, NetworkError, type Oneri } from './api.ts';

export type Intent = 'complaint' | 'call' | 'explore' | 'where' | 'status' | 'end';

/** Turkish lower case without punctuation; "İBB'yi" becomes "ibbyi". */
function normalize(text: string): string {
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
  if (WHERE.test(said)) return 'where';
  if (STATUS.test(said)) return 'status';
  if (yesNo(text) === 'yes') {
    if (oneri === 'sikayet') return 'complaint';
    if (oneri === 'ibb_ara') return 'call';
  }
  return null;
}

export function errorMessage(err: unknown): string {
  if (err instanceof NetworkError) {
    return 'Sunucuya ulaşamadım. İnternet bağlantını kontrol edip tekrar dene.';
  }
  if (err instanceof ApiError) return err.message;
  return 'Bir şeyler ters gitti. Lütfen tekrar dene.';
}
