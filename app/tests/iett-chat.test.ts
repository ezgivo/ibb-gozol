// Bus questions of Yardım İste: intent -> device data -> `iett` field of /assist ask.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { assistAsk } from '../src/lib/api.ts';
import { busData, busSentence, pickDirection, signStop, type ChatClient } from '../src/lib/iett/chat.ts';
import { createIettClient } from '../src/lib/iett/client.ts';
import { UNREACHABLE, type Fetch } from '../src/lib/iett/soap.ts';
import type { StopIndex } from '../src/lib/iett/stops.ts';
import { busQuestion } from '../src/lib/intent.ts';

const FIXTURES = new URL('../../backend/tests/fixtures/iett/', import.meta.url);
const NOW = Date.parse('2026-12-12T16:50:30+03:00');
const KONUM = { lat: 40.9128, lng: 29.1901 };
const INDEX: StopIndex = {
  '206032': ['ORTAK DURAK', 'KADIKÖY', 40.9128, 29.1901, '132M 500T'],
  '301341': ['4.LEVENT METRO', 'PERON 1', 41.08417, 29.00731, '500T'],
};
// Two stops of the same name on both sides of the road.
const TWINS: StopIndex = { ...INDEX, '206033': ['ORTAK DURAK', 'ÜSKÜDAR', 40.9129, 29.1902, '500T'] };

const isLine = (hat: string) => ['500T', '29C', '132M', '11', 'M8'].includes(hat.toUpperCase());

function setup(index = INDEX) {
  const calls: string[] = [];
  const fetch: Fetch = async (_url, init) => {
    const method = new Headers(init.headers).get('SOAPAction')!.replaceAll('"', '').split('/').at(-1)!;
    const arg = new RegExp(`<${method} xmlns="[^"]+">(?:<\\w+>([^<]*)</\\w+>)?`).exec(String(init.body))?.[1] ?? '';
    calls.push(`${method} ${arg}`.trim());
    const name = method === 'DurakDetay_GYY' ? `detay_${arg}` : method === 'GetHatOtoKonum_json' ? `oto_${arg}` : 'duyuru';
    return new Response(readFileSync(new URL(`${name}.xml`, FIXTURES), 'utf8'));
  };
  return { client: createIettClient({ index, fetch, now: () => NOW }), calls };
}

test('bus questions are recognised with their line', () => {
  const cases: [string, string | null][] = [
    ['500T ne zaman gelir?', '500T'],
    ["500T'nin gelmesine kaç dakika var", '500T'],
    ['500 T ne zaman gelecek', '500T'],
    ['29c otobüsü geldi mi', '29C'],
    ['11 numaralı otobüs nerede', '11'],
    ['M8 ne zaman gelir', 'M8'],
    ['otobüs ne zaman gelir', null],
    ['En yakın durak nerede?', null],
  ];
  for (const [text, hat] of cases) {
    const found = busQuestion(text, isLine);
    assert.equal(found && (found.hat?.toUpperCase() ?? null), hat, text);
  }
  for (const text of ['Önümde ne var?', 'saat 2 yönünde ne var', 'Bu ilaç ne için', 'evet']) {
    assert.equal(busQuestion(text, isLine), null, text);
  }
  assert.deepEqual(busQuestion('evet', isLine, 'Bu durağa gelecek otobüslere bakmamı ister misin?'), { hat: null });
});

test('bus intent fetches on the device and sends the iett field', async (t) => {
  const { client, calls } = setup();
  const question = busQuestion('500T ne zaman gelir?', client.hasLine)!;
  const result = await busData(client, { konum: KONUM, hat: question.hat, said: '500T ne zaman gelir?' });
  assert.ok('data' in result);
  assert.ok(calls.includes('GetHatOtoKonum_json 500T'));
  assert.ok(!calls.includes('GetHatOtoKonum_json 132M'), 'only the named line is asked');

  let sent: FormData | undefined;
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    sent = init.body as FormData;
    return new Response('{}');
  });
  await assistAsk('abc', new Blob(['x']), '500T ne zaman gelir?', null, [], result.data);
  const field = JSON.parse(String(sent!.get('iett')));
  assert.equal(field.durak.kod, '206032');
  assert.equal(field.durak.mesafe_m, 0);
  assert.ok(field.varislar.length > 0);
  assert.ok(field.varislar.every((a: { hat: string; yaklasik: boolean }) => a.hat === '500T' && a.yaklasik));
  assert.equal(field.hata, undefined);
});

test('a stop code from a sign counts only when the index has it', () => {
  const { client } = setup();
  assert.equal(signStop(client, '999999'), null);
  assert.equal(signStop(client, 'toString'), null);
  assert.equal(signStop(client, null), null);
  assert.equal(signStop(client, '301341')?.ad, '4.LEVENT METRO');
});

test('two stops of the same name: one short question, no request', async () => {
  const { client, calls } = setup(TWINS);
  const result = await busData(client, { konum: KONUM, hat: '500T', said: '500T ne zaman gelir' });
  assert.ok('ask' in result);
  assert.equal(result.ask, 'Hangi yön: Kadıköy mü, Üsküdar mı?');
  assert.deepEqual(calls, []);
  assert.equal(pickDirection('Üsküdar', result.options)?.kod, '206033');
  assert.equal(pickDirection('kadıköy yönü', result.options)?.kod, '206032');
  assert.equal(pickDirection('bilmiyorum', result.options), null);

  const named = await busData(client, { konum: KONUM, hat: '500T', said: "Üsküdar'a giden 500T ne zaman" });
  assert.ok('data' in named);
  assert.equal(named.data.durak?.kod, '206033');
  // Only one of the two serves the line: nothing to ask.
  assert.ok('data' in (await busData(client, { konum: KONUM, hat: '132M', said: '132M ne zaman' })));
});

test('no data: the short sentence and no times', async () => {
  const down: Fetch = async () => {
    throw new TypeError('offline');
  };
  const offline = createIettClient({ index: INDEX, fetch: down, now: () => NOW });
  const failed = await busData(offline, { konum: KONUM, hat: '500T', said: '' });
  assert.ok('data' in failed);
  assert.deepEqual(failed.data.varislar, []);
  assert.equal(busSentence(failed.data), UNREACHABLE);

  const slow: ChatClient = { ...offline, arrivals: () => new Promise(() => {}) };
  const late = await busData(slow, { konum: KONUM, hat: null, said: '', timeoutMs: 5 });
  assert.ok('data' in late);
  assert.equal(late.data.hata, UNREACHABLE);

  const nowhere = await busData(offline, { konum: null, hat: null, said: '' });
  assert.ok('data' in nowhere && nowhere.data.hata);
  const wrong = await busData(offline, { konum: KONUM, hat: '29C', said: '' });
  assert.ok('data' in wrong);
  assert.equal(busSentence(wrong.data), '29C hattı bu duraktan geçmiyor.');
});
