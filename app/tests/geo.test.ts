import assert from 'node:assert/strict';
import { test } from 'node:test';

import { distanceM } from '../src/lib/geo.ts';

const near = (actual: number, expected: number, tolerance: number) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

test('mesafe %1 içinde', () => {
  // One degree of latitude is 111.195 km on the mean-radius sphere.
  near(distanceM({ lat: 40, lng: 29 }, { lat: 41, lng: 29 }), 111_195, 1112);
  // One degree of longitude at 41° north: 111.195 · cos 41° = 83.92 km.
  near(distanceM({ lat: 41, lng: 29 }, { lat: 41, lng: 30 }), 83_920, 839);
  assert.equal(distanceM({ lat: 41, lng: 29 }, { lat: 41, lng: 29 }), 0);
});
