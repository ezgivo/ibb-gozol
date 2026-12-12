import assert from 'node:assert/strict';
import { test } from 'node:test';

import { ApiError, NetworkError } from '../src/lib/api.ts';
import { errorMessage, localIntent, yesNo } from '../src/lib/intent.ts';

test('evet cevapları', () => {
  for (const text of ['Evet.', 'tamam', 'Olur', 'Onaylıyorum', 'evet lütfen']) {
    assert.equal(yesNo(text), 'yes', text);
  }
});

test('hayır cevapları', () => {
  for (const text of ['Hayır.', 'vazgeç', 'İptal', 'gerek yok', 'tamam vazgeç']) {
    assert.equal(yesNo(text), 'no', text);
  }
});

test('soru ve uzun cümle evet/hayır sayılmaz', () => {
  assert.equal(yesNo('karşımda ne var'), null);
  assert.equal(yesNo('tamam peki sağ tarafta ne görüyorsun'), null);
});

test('şikayet cümleleri', () => {
  for (const text of ['Kaldırım kırık, şikayet etmek istiyorum.', 'Şikâyet oluştur', 'şikayet edelim']) {
    assert.equal(localIntent(text, null), 'complaint', text);
  }
  assert.equal(localIntent('şikayet etmek istemiyorum', null), null);
});

test('arama cümleleri', () => {
  for (const text of ["İBB'yi ara.", 'İBB ara', 'ibb yi arayın', "IBB'yi aramak istiyorum"]) {
    assert.equal(localIntent(text, null), 'call', text);
  }
  assert.equal(localIntent("İBB'yi arama", null), null);
});

test('bitirme cümleleri yalnızca tek başınayken', () => {
  for (const text of ['Bitti.', 'kapat', 'Teşekkürler', 'tamam teşekkür ederim']) {
    assert.equal(localIntent(text, 'sikayet'), 'end', text);
  }
  assert.equal(localIntent('kapı kapalı mı', null), null);
  assert.equal(localIntent('dükkan ne zaman kapat diyor', null), null);
});

test('evet, sunulan öneriyi açar', () => {
  assert.equal(localIntent('evet', 'sikayet'), 'complaint');
  assert.equal(localIntent('olur', 'ibb_ara'), 'call');
  assert.equal(localIntent('evet', 'yok'), null);
  assert.equal(localIntent('hayır', 'sikayet'), null);
});

test('hata mesajları Türkçe', () => {
  assert.match(errorMessage(new NetworkError('x')), /Sunucuya ulaşamadım/);
  assert.equal(errorMessage(new ApiError('Oturum bulunamadı.', 404)), 'Oturum bulunamadı.');
  assert.match(errorMessage(new TypeError('boom')), /ters gitti/);
});

test('"keşfet" Keşfet ekranını açar', () => {
  for (const text of ['Keşfet.', 'keşfet aç', "Keşfet'i aç"]) {
    assert.equal(localIntent(text, null), 'explore', text);
  }
  assert.equal(localIntent('bu sokağı keşfetmek istiyorum', null), null);
});

test('"neredeyim" yerel yanıtlanır', () => {
  for (const text of ['Neredeyim?', 'Ben neredeyim', 'şu an neredeyim', 'peki şimdi neredeyim']) {
    assert.equal(localIntent(text, null), 'where', text);
  }
  assert.equal(localIntent('bu binada neredeyim sence', null), null);
});

test('"şikayetim ne oldu" yerel yanıtlanır', () => {
  for (const text of ['Şikayetim ne oldu?', 'Şikâyetim ne durumda', 'şikayetime ne oldu', 'Şikayetlerim']) {
    assert.equal(localIntent(text, 'sikayet'), 'status', text);
  }
  assert.equal(localIntent('şikayet oluştur', null), 'complaint');
});
