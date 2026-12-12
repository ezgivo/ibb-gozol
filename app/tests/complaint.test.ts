import assert from 'node:assert/strict';
import { test } from 'node:test';

import { confirmSentence, fullPlaceLabel, placeLabel } from '../src/lib/complaint-text.ts';
import { yesNo } from '../src/lib/intent.ts';

test('onay cümlesi konumla', () => {
  assert.equal(
    confirmSentence('Kaldırım taşları kırık.', true),
    'Kaldırım taşları kırık. Fotoğraf ve konumunu da ekleyeceğim. Onaylıyor musun?',
  );
});

test('onay cümlesi konumsuz', () => {
  assert.equal(
    confirmSentence(' Lamba yanmıyor ', false),
    'Lamba yanmıyor. Fotoğraf da ekleyeceğim. Onaylıyor musun?',
  );
});

test('yer adı', () => {
  assert.equal(placeLabel({ district: 'Caferağa', subregion: 'Kadıköy', city: 'İstanbul' }), 'Caferağa, Kadıköy');
  assert.equal(placeLabel({ street: 'Rıhtım Caddesi', city: 'İstanbul' }), 'Rıhtım Caddesi, İstanbul');
  assert.equal(placeLabel({ district: 'Kadıköy', subregion: 'Kadıköy' }), 'Kadıköy');
  assert.equal(placeLabel(undefined), null);
});

test('"gönder" onaydır, "gönderme" değildir', () => {
  assert.equal(yesNo('Gönder.'), 'yes');
  assert.equal(yesNo('gönderme'), null);
});

test('fullPlaceLabel keeps the street and drops repeats', () => {
  assert.equal(
    fullPlaceLabel({ street: 'Moda Caddesi', district: 'Caferağa', subregion: 'Kadıköy', city: 'İstanbul' }),
    'Moda Caddesi, Caferağa, Kadıköy, İstanbul',
  );
  assert.equal(fullPlaceLabel({ subregion: 'İstanbul', city: 'İstanbul' }), 'İstanbul');
  assert.equal(fullPlaceLabel(undefined), null);
});
