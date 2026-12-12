import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Arrivals, Varis } from '../src/lib/api.ts';
import { changes, NO_BUS_MESSAGE, NO_STOP_MESSAGE, rowLabel, rowText, stopLabel, stopText } from '../src/lib/iett/text.ts';

const bus = (hat: string, dakika: number): Varis => ({ hat, dakika, yon: '' });

const answer = (varislar: Varis[], uyarilar: string[] = []): Arrivals => ({
  durak: '1',
  varislar,
  uyarilar,
  cumle: 'tam cümle',
  eksik: false,
});

test('varış satırı "500T · 4 dk" biçimindedir', () => {
  assert.equal(rowText(bus('500T', 4)), '500T · 4 dk');
  assert.equal(rowLabel(bus('500T', 4)), '500T, 4 dakika sonra');
});

test('durak satırı yön ve mesafe içerir; yön yoksa atlanır', () => {
  const stop = { kod: '1', ad: 'FABRİKALAR', yon: 'MASLAK', mesafe_m: 80 };
  assert.equal(stopText(stop), 'FABRİKALAR · MASLAK yönü · 80 m');
  assert.equal(stopLabel(stop), 'FABRİKALAR durağı, MASLAK yönü, 80 metre');
  assert.equal(stopText({ ...stop, yon: '' }), 'FABRİKALAR · 80 m');
});

test('boş durum cümleleri', () => {
  assert.equal(NO_STOP_MESSAGE, '500 metre içinde durak bulamadım.');
  assert.equal(changes(answer([bus('500T', 4)]), answer([])), NO_BUS_MESSAGE);
});

test('ilk yanıt tam cümleyle okunur', () => {
  assert.equal(changes(null, answer([])), 'tam cümle');
});

test('değişiklik yoksa sessiz kalır', () => {
  const same = answer([bus('500T', 4), bus('500T', 9)], ['uyarı']);
  assert.equal(changes(same, same), null);
});

test('yalnızca değişen hat ve yeni uyarı söylenir', () => {
  const before = answer([bus('500T', 4), bus('29C', 9)], ['eski uyarı']);
  const after = answer([bus('500T', 3), bus('29C', 9), bus('41AT', 15)], ['eski uyarı', 'yeni uyarı']);
  assert.equal(changes(before, after), '500T 3 dakika, 41AT 15 dakika sonra geliyor. yeni uyarı');
});
