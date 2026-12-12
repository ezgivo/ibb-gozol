// Writes src/lib/iett/stops.json: backend/data/durak_hat.json (stop -> lines) + GetDurak_json (name, place).
// Run on the Mac, commit the output: npm run iett-index
import { readFileSync, writeFileSync } from 'node:fs';

import { DURAK, soapJson, type StopRow } from '../src/lib/iett/soap.ts';
import type { StopIndex } from '../src/lib/iett/stops.ts';

const MIN_STOPS = 10_000; // Fewer means half the data: keep the old file.

const lines: Record<string, string[]> = JSON.parse(
  readFileSync(new URL('../../backend/data/durak_hat.json', import.meta.url), 'utf8'),
);
const rows = await soapJson<StopRow>(DURAK, 'GetDurak_json', { DurakKodu: '' }, { timeoutMs: 120_000 });
const index: StopIndex = {};
const round = (text: string) => Number(Number(text).toFixed(5)); // about 1 m
for (const row of rows) {
  const kod = String(row.SDURAKKODU);
  const point = /POINT \((\S+) (\S+)\)/.exec(row.KOORDINAT ?? '');
  if (!point || !lines[kod]) continue; // A stop without lines has nothing to announce.
  index[kod] = [(row.SDURAKADI ?? '').trim(), (row.SYON ?? '').trim(), round(point[2]), round(point[1]), lines[kod].join(' ')];
}
const count = Object.keys(index).length;
if (count < MIN_STOPS) throw new Error(`Only ${count} stops; nothing written.`);
writeFileSync(new URL('../src/lib/iett/stops.json', import.meta.url), `${JSON.stringify(index)}\n`);
console.log(`${count} stops written`);
