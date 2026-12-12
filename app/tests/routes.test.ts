import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import type { AccessibleRoute, Route } from '../src/lib/api.ts';
import { transitUrl, walkingUrl } from '../src/lib/maps.ts';
import { distanceText, routeSummary, sortByDistance, UNVERIFIED } from '../src/lib/routes.ts';

const data: Route[] = JSON.parse(readFileSync(new URL('../../backend/data/routes.json', import.meta.url), 'utf8'));
const inOrder = data.filter((route) => route.tur === 'engelsiz') as AccessibleRoute[];
const kayisdagi = inOrder.find((route) => route.id === 'kayisdagi-engelsiz')!;
const venue = kayisdagi.baslangic;
const away = { lat: venue.lat + 0.0027, lng: venue.lng };

test('rotalar başlangıca uzaklığa göre sıralanır; yanındaki rota ilk sırada', () => {
  const sorted = sortByDistance(data, venue);
  assert.equal(sorted.length, 8);
  assert.equal(sorted[0].route.id, 'kayisdagi-engelsiz');
  const metres = sorted.map((row) => row.metres!);
  assert.deepEqual(metres, [...metres].sort((a, b) => a - b));
});

test('konum yoksa liste özgün sırada, uzaklıksız açılır', () => {
  const list = sortByDistance(data, null);
  assert.deepEqual(list.map((row) => row.route.id), inOrder.map((route) => route.id));
  assert.ok(list.every((row) => row.metres === null));
});

test("yürüme bağlantısı başlangıcı ara durak yapar", () => {
  for (const here of [away, null]) {
    const url = new URL(walkingUrl(here, kayisdagi.baslangic, kayisdagi.varis));
    assert.equal(url.origin + url.pathname, 'https://www.google.com/maps/dir/');
    assert.equal(url.searchParams.get('api'), '1');
    assert.equal(url.searchParams.get('travelmode'), 'walking');
    assert.equal(url.searchParams.get('origin'), null);
    assert.equal(url.searchParams.get('waypoints'), '40.983984,29.136682');
    assert.equal(url.searchParams.get('destination'), '40.984646,29.137211');
  }
});

test('başlangıçtayken doğrudan hedefe gider', () => {
  const near = { lat: venue.lat + 0.0003, lng: venue.lng };
  const url = new URL(walkingUrl(near, kayisdagi.baslangic, kayisdagi.varis));
  assert.equal(url.searchParams.get('waypoints'), null);
  assert.equal(url.searchParams.get('destination'), '40.984646,29.137211');
});

test('toplu taşıma bağlantısı başlangıca gider', () => {
  const url = new URL(transitUrl(kayisdagi.baslangic));
  assert.equal(url.searchParams.get('travelmode'), 'transit');
  assert.equal(url.searchParams.get('destination'), '40.983984,29.136682');
});

test('özet: kuş uçuşu uzaklık söylenir, doğrulanmamış süre ve notlar söylenmez', () => {
  const unverified = { ...kayisdagi, yuruyus_dk: 7 };
  const text = routeSummary(unverified, away, 'Dudullu Caddesi');
  assert.match(text, /^Şu an Dudullu Caddesi civarındasın\./);
  assert.match(text, /Başlangıç: Tech İstanbul Kayışdağı\. Hedef: M8/);
  assert.match(text, /Başlangıca kuş uçuşu yaklaşık 300 metre\./);
  assert.ok(text.includes(UNVERIFIED));
  assert.doesNotMatch(text, /dakika|Yürüme|asansör olarak|merdivenli/);

  const verified = routeSummary({ ...unverified, dogrulandi: true }, venue, null);
  assert.match(verified, /Başlangıç noktasındasın\./);
  assert.match(verified, /Yürüme süresi yaklaşık 7 dakika\./);
  assert.match(routeSummary(kayisdagi, null, null), /^Konumunu alamıyorum\./);
  assert.equal(distanceText(2340), 'kuş uçuşu yaklaşık 2,3 kilometre');
});
