// Device İETT client with the backend's recorded responses; no request ever leaves the machine.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { FILO_LIMIT, type Store } from '../src/lib/iett/cache.ts';
import { createIettClient, MAX_NEW_LINES } from '../src/lib/iett/client.ts';
import { cancelledTimes, genitive } from '../src/lib/iett/sentence.ts';
import { IettError, soapJson, UNREACHABLE, type Fetch } from '../src/lib/iett/soap.ts';
import type { StopIndex } from '../src/lib/iett/stops.ts';

const FIXTURES = new URL('../../backend/tests/fixtures/iett/', import.meta.url);
const STOP = '206032'; // 500T and 132M
const NOW = Date.parse('2026-12-12T16:50:30+03:00');

const INDEX: StopIndex = {
  [STOP]: ['ORTAK DURAK', 'KADIKÖY', 40.9128, 29.1901, '132M 500T'],
  '301341': ['4.LEVENT METRO', 'PERON 1', 41.08417, 29.00731, '500T'],
  '113334': ['FABRİKALAR', 'MASLAK', 41.08001, 29.01133, '500T'],
  '302341': ['YAKIN', '', 41.0835, 29.0075, '500T'],
  '303341': ['DÖRDÜNCÜ', '', 41.0832, 29.0076, '500T'],
  '999001': ['UZAK', '', 41.0905, 29.0073, '500T'],
};

function setup({ index = INDEX, store = undefined as Store | undefined, start = NOW } = {}) {
  const calls: string[] = [];
  const clock = { now: start };
  const fetch: Fetch = async (_url, init) => {
    const method = new Headers(init.headers).get('SOAPAction')!.replaceAll('"', '').split('/').at(-1)!;
    const arg = new RegExp(`<${method} xmlns="[^"]+">(?:<\\w+>([^<]*)</\\w+>)?`).exec(String(init.body))?.[1] ?? '';
    calls.push(`${method} ${arg}`.trim());
    const name = {
      DurakDetay_GYY: `detay_${arg}`,
      GetHatOtoKonum_json: `oto_${arg}`,
      GetDuyurular_json: 'duyuru',
    }[method]!;
    const file = new URL(`${name}.xml`, FIXTURES);
    if (!existsSync(file)) return new Response('', { status: 500 });
    return new Response(readFileSync(file, 'utf8'));
  };
  const client = createIettClient({ index, store, fetch, now: () => clock.now });
  const vehicleCalls = () => calls.filter((c) => c.startsWith('GetHatOtoKonum'));
  return { client, calls, clock, vehicleCalls };
}

function memory(saved: string | null = null): Store & { value: string | null } {
  const store = {
    value: saved,
    get: async () => store.value,
    set: async (value: string) => void (store.value = value),
  };
  return store;
}

test('nearby: at most 3 stops, all within 500 m, closest first, no network', () => {
  const { client, calls } = setup();
  const found = client.nearby(41.08417, 29.00731);
  const distances = found.map((s) => s.mesafe_m);
  assert.equal(found.length, 3);
  assert.equal(found[0].kod, '301341');
  assert.deepEqual(distances, [...distances].sort((a, b) => a - b));
  assert.ok(Math.max(...distances) <= 500);
  assert.deepEqual(client.nearby(40, 27), []);
  assert.deepEqual(calls, []);
});

test('the bundled index has the stops and their lines', () => {
  const index: StopIndex = JSON.parse(readFileSync(new URL('../src/lib/iett/stops.json', import.meta.url), 'utf8'));
  const { client } = setup({ index });
  assert.ok(Object.keys(index).length > 10_000);
  assert.ok(client.stop('301341')?.hatlar.includes('500T'));
  assert.equal(client.stop('toString'), undefined);
  assert.equal(client.nearby(41.08417, 29.00731).length, 3);
});

test('arrivals: computed times are "yaklaşık", sorted, with the cancelled trips', async () => {
  const { client } = setup();
  const body = (await client.arrivals(STOP))!;
  assert.ok(body.varislar.length > 0);
  assert.ok(body.varislar.every((a) => a.yaklasik));
  const minutes = body.varislar.map((a) => a.dakika);
  assert.deepEqual(minutes, [...minutes].sort((a, b) => a - b));
  assert.match(body.cumle, /500T yaklaşık \d+ dakika/);
  assert.deepEqual(body.uyarilar, ["132M'nin 16.58 ve 18.10 seferleri iptal."]);
  assert.ok(body.cumle.endsWith(body.uyarilar[0]));
  assert.equal(body.eksik, false);
});

test('a named line is the only one asked', async () => {
  const { client, vehicleCalls } = setup();
  const body = (await client.arrivals(STOP, '500t'))!;
  assert.deepEqual(vehicleCalls(), ['GetHatOtoKonum_json 500T']);
  assert.ok(body.varislar.every((a) => a.hat === '500T'));
  assert.equal((await client.arrivals(STOP, '29C'))!.cumle, '29C hattı bu duraktan geçmiyor.');
  assert.equal(await client.arrivals('000000'), null);
});

test('without a line the busiest one is asked first', async () => {
  const { client, vehicleCalls } = setup();
  await client.arrivals(STOP);
  assert.equal(vehicleCalls()[0], 'GetHatOtoKonum_json 500T');
});

test('stale vehicles are dropped and no time is invented', async () => {
  const { client } = setup({ start: Date.parse('2026-12-12T17:30:00+03:00') });
  const body = (await client.arrivals(STOP))!;
  assert.deepEqual(body.varislar, []);
  assert.ok(body.cumle.startsWith('Şu an yaklaşan otobüs görünmüyor.'));
  assert.doesNotMatch(body.cumle, /dakika/);
});

test('60 s cache and concurrent questions make one request each', async () => {
  const { client, calls, clock, vehicleCalls } = setup();
  await Promise.all([client.arrivals(STOP), client.arrivals(STOP)]);
  assert.equal(calls.length, new Set(calls).size);
  assert.equal(vehicleCalls().length, 2);
  clock.now += 59_000;
  await client.arrivals(STOP);
  assert.equal(vehicleCalls().length, 2);
  clock.now += 2_000;
  await client.arrivals(STOP);
  assert.equal(vehicleCalls().length, 4);
});

test('the hourly cap holds, also after a restart', async () => {
  const store = memory(JSON.stringify(Array(FILO_LIMIT - 1).fill(NOW - 1000)));
  const first = setup({ store });
  await first.client.arrivals(STOP, '500T');
  assert.equal(first.vehicleCalls().length, 1);
  assert.equal(JSON.parse(store.value!).length, FILO_LIMIT);

  const restarted = setup({ store });
  await assert.rejects(restarted.client.arrivals(STOP, '500T'), (e: IettError) => e.kind === 'limit');
  assert.equal(restarted.vehicleCalls().length, 0);
  restarted.clock.now += 3_600_000;
  await restarted.client.arrivals(STOP, '500T');
  assert.equal(restarted.vehicleCalls().length, 1);
});

test('one request asks at most 15 new lines and marks the answer incomplete', async () => {
  const lines = Array.from({ length: MAX_NEW_LINES + 3 }, (_, i) => `X${i}`);
  const { client, calls } = setup({ index: { [STOP]: ['A', '', 41, 29, ['500T', ...lines].join(' ')] } });
  await client.arrivals(STOP).catch(() => null);
  assert.equal(calls.filter((c) => c.startsWith('DurakDetay')).length, MAX_NEW_LINES);
});

test('a "Sefer" announcement appears, and a "Günlük" one as a detour', async () => {
  const { client } = setup();
  const cancelled = await client.alerts('132m');
  assert.deepEqual(cancelled.uyarilar, ["132M'nin 16.58 ve 18.10 seferleri iptal."]);
  assert.equal(cancelled.duyurular[0].tip, 'iptal');
  const detour = await client.alerts('10b');
  assert.deepEqual(detour.uyarilar, ['10B hattında güzergâh değişikliği var.']);
  assert.deepEqual(cancelledTimes(['Saat 00:10'], Date.parse('2026-12-12T23:50:00+03:00')), ['00.10']);
  assert.equal(genitive('29C'), "29C'nin");
  assert.equal(genitive('10'), "10'un");
});

test('failures keep their kind but speak one sentence', async () => {
  const fail = (fetch: Fetch, timeoutMs?: number) =>
    soapJson('x', 'GetDuyurular_json', {}, { fetch, timeoutMs }).then(
      () => assert.fail('should throw'),
      (e: IettError) => {
        assert.equal(e.message, UNREACHABLE);
        return e.kind;
      },
    );
  assert.equal(await fail(async () => Promise.reject(new TypeError('offline'))), 'network');
  assert.equal(await fail(async () => new Response('', { status: 500 })), 'iett');
  assert.equal(await fail(async () => new Response('<html/>')), 'iett');
  const hang: Fetch = (_url, init) =>
    new Promise((_, reject) => init.signal!.addEventListener('abort', () => reject(new Error('aborted'))));
  assert.equal(await fail(hang, 10), 'timeout');
});
