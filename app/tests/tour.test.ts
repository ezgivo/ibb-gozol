import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import type { Route, TourRoute } from '../src/lib/api.ts';
import { localIntent } from '../src/lib/intent.ts';
import { walkToUrl } from '../src/lib/maps.ts';
import { createTourPlayer, stopParts, type TourState } from '../src/lib/tour.ts';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const data: Route[] = JSON.parse(read('../../backend/data/routes.json'));
const tours = data.filter((route) => route.tur === 'gezi') as TourRoute[];
const stops = tours[0].duraklar;
const [first, second, third] = stops.map(stopParts);
const tick = () => new Promise((resolve) => setImmediate(resolve));

/** A player whose speech ends only when the test says so. */
function player() {
  const said: { text: string; use: string; end: () => void }[] = [];
  const prefetched: string[] = [];
  const states: TourState[] = [];
  const controls = createTourPlayer(stops, {
    say: (text, { use }) => new Promise<void>((end) => said.push({ text, use, end })),
    prefetch: (text) => prefetched.push(text),
    halt: () => {},
    settle: async () => {},
    onChange: (state) => states.push(state),
  });
  const last = () => said.at(-1)!;
  const finish = async () => {
    last().end();
    await tick();
  };
  return { controls, said, prefetched, last, finish, state: () => states.at(-1)! };
}

test('beş tur; her durakta betimleme, bilgi ve kaynak var', () => {
  assert.deepEqual(tours.map((tour) => tour.ad), ['Beyazıt', 'Sultanahmet', 'Galata', 'Üsküdar', 'Kadıköy']);
  for (const tour of tours) {
    assert.ok(tour.duraklar.length >= 3 && tour.duraklar.length <= 5, tour.id);
    for (const stop of tour.duraklar) assert.ok(stop.betimleme && stop.bilgi && stop.kaynak, stop.ad);
  }
});

test("Keşfet girişinin adı Betimlemeli Şehir Turları; sesli komut aynı ekranı açar", () => {
  assert.match(read('../src/app/kesfet.tsx'), /title: 'Betimlemeli Şehir Turları'.*tur=gezi/);
  assert.equal(localIntent('betimlemeli şehir turları', null), 'tours');
});

test('önce çevre, sonra tarih okunur; hız "tur" (1.0), kaynak okunmaz', async () => {
  const { controls, said, prefetched, finish, state } = player();
  controls.play();
  await tick();
  while (state().phase === 'playing') await finish();
  assert.deepEqual(said.map((s) => s.text), stops.flatMap(stopParts));
  assert.ok(said.every((s) => s.use === 'tur'));
  assert.ok(said.every((s) => !stops.some((stop) => s.text.includes(stop.kaynak))));
  assert.deepEqual(prefetched, stops.flatMap(stopParts).slice(1));
  assert.deepEqual(state(), { phase: 'idle', index: 0 });
  assert.match(read('../../backend/tts.py'), /"tur": 1\.0/);
});

test('Durdur ve Devam kaldığı parçadan sürer', async () => {
  const { controls, said, last, finish, state } = player();
  controls.play();
  await tick();
  await finish();
  controls.pause();
  assert.deepEqual(state(), { phase: 'paused', index: 0 });
  // The stopped sentence ending late changes nothing.
  await finish();
  assert.equal(said.length, 2);
  controls.play();
  await tick();
  assert.equal(last().text, first[1]);
});

test('Sonraki ve Önceki yalnız durağı seçip adını söyler; anlatım Sesli Dinle ile başlar', async () => {
  const { controls, said, last, finish, state } = player();
  const select = async (button: () => unknown, index: number) => {
    button();
    await tick();
    assert.equal(last().text, stops[index].ad);
    assert.deepEqual(state(), { phase: 'idle', index });
    const count = said.length;
    await finish();
    assert.equal(said.length, count, 'ad söylendikten sonra anlatım başlamaz');
  };
  await select(controls.previous, 0);
  await select(controls.next, 1);
  await select(controls.next, 2);
  await select(controls.next, 2);
  await select(controls.previous, 1);
  controls.play();
  await tick();
  assert.equal(last().text, second[0]);
  await finish();
  controls.repeat();
  await tick();
  assert.equal(last().text, second[0]);
  // Choosing while it reads stops the reading.
  await select(controls.next, 2);
  controls.play();
  await tick();
  assert.equal(last().text, third[0]);
});

test('Google Maps seçili durağa yürüyüş tarifi açar', () => {
  for (const stop of stops) {
    const url = new URL(walkToUrl(stop));
    assert.equal(url.searchParams.get('travelmode'), 'walking');
    assert.equal(url.searchParams.get('destination'), `${stop.lat},${stop.lng}`);
    assert.equal(url.searchParams.get('origin'), null);
  }
  assert.match(read('../src/app/rota/[id].tsx'), /walkToUrl\(tour\.duraklar\[index\]\)/);
});

test('turlarda konum, pusula ve yön tarifi yok', () => {
  for (const file of ['../src/app/rota/[id].tsx', '../src/lib/tour.ts']) {
    const code = read(file).replace(/\/\/.*$/gm, '');
    assert.doesNotMatch(code, /expo-location|expo-camera|[Hh]eading|[Cc]ompass|clockDirection|getProfile/, file);
  }
});
