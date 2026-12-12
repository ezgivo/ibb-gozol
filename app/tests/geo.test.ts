import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Route } from '../src/lib/api.ts';
import { bearingDeg, clockDirection, distanceM } from '../src/lib/geo.ts';
import { routePoints, sighting, sightingText, worthSaying } from '../src/lib/routes.ts';

const here = { lat: 41, lng: 29 };
const north = { lat: 41.001, lng: 29 };
const east = { lat: 41, lng: 29.001 };
const south = { lat: 40.999, lng: 29 };
const west = { lat: 41, lng: 28.999 };

const near = (actual: number, expected: number, tolerance: number) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

test('dört yön için saat yönü', () => {
  // Facing north: north, east, south, west.
  assert.deepEqual(
    [north, east, south, west].map((target) => clockDirection(bearingDeg(here, target), 0)),
    [12, 3, 6, 9],
  );
  // Facing east, north is on the left; just left of ahead still rounds to 12.
  assert.equal(clockDirection(0, 90), 9);
  assert.equal(clockDirection(350, 0), 12);
});

test('mesafe %1 içinde', () => {
  // One degree of latitude is 111.195 km on the mean-radius sphere.
  near(distanceM({ lat: 40, lng: 29 }, { lat: 41, lng: 29 }), 111_195, 1112);
  // One degree of longitude at 41° north: 111.195 · cos 41° = 83.92 km.
  near(distanceM({ lat: 41, lng: 29 }, { lat: 41, lng: 30 }), 83_920, 839);
  assert.equal(distanceM(here, here), 0);
});

test('yürürken söylenen cümle', () => {
  assert.equal(sightingText('Ayasofya', { metres: 120, clock: 2 }), 'Ayasofya, 120 metre, saat 2 yönünde');
  assert.equal(sightingText('Ayasofya', sighting(here, north, null)), 'Ayasofya, 110 metre');
  assert.equal(sighting(here, north, 90).clock, 9);
});

test('küçük oynamalar tekrar söylenmez', () => {
  const last = { metres: 100, clock: 12, at: 0 };
  assert.equal(worthSaying(null, last, 0), true);
  assert.equal(worthSaying(last, { metres: 95, clock: 1 }, 5000), false);
  assert.equal(worthSaying(last, { metres: 90, clock: 12 }, 5000), true);
  assert.equal(worthSaying(last, { metres: 100, clock: 2 }, 5000), true);
  assert.equal(worthSaying(last, { metres: 100, clock: 12 }, 20_000), true);
});

test('gezi durağı varınca tanıtılır, engelsiz adım yola çıkarken okunur', () => {
  const tour: Route = {
    id: 't',
    ad: 't',
    ozet: 't',
    tur: 'gezi',
    duraklar: [{ ad: 'Ayasofya', lat: 41, lng: 29, tanitim: 'Tanıtım.' }],
  };
  assert.deepEqual(routePoints(tour), [
    { ad: 'Ayasofya', lat: 41, lng: 29, metin: 'Tanıtım.', yolda: null, varinca: 'Ayasofya. Tanıtım.' },
  ]);

  const accessible: Route = {
    id: 'e',
    ad: 'e',
    ozet: 'e',
    tur: 'engelsiz',
    uyari: 'u',
    baslangic: { ad: 'İskele', lat: 41, lng: 29 },
    adimlar: [{ tarif: 'İlerle.', mesafe_m: 90, notlar: ['Haritada merdiven yok'], kaynak: 'osm', lat: 41, lng: 29 }],
  };
  const [step] = routePoints(accessible);
  assert.equal(step.yolda, '1. adım. Yaklaşık 90 metre. İlerle. Haritada merdiven yok.');
  assert.equal(step.varinca, '1. adım tamam. Rota bitti.');
});
