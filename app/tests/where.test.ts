import assert from 'node:assert/strict';
import { test } from 'node:test';

import { NO_COMPLAINTS, statusSummary } from '../src/lib/complaint-status.ts';
import { stopSentence, whereLabel, whereSentence } from '../src/lib/where.ts';

const stop = { kod: '1', ad: 'FABRİKALAR', yon: 'MASLAK', mesafe_m: 80 };

test('adres cümlesi', () => {
  const adres = whereLabel({
    street: 'Moda Caddesi',
    district: 'Caferağa Mah.',
    city: 'Kadıköy',
    subregion: 'İstanbul',
    region: 'İstanbul',
  });
  assert.equal(adres, 'Moda Caddesi, Caferağa Mahallesi, Kadıköy');
  assert.equal(whereLabel(undefined), null);
  assert.equal(
    whereSentence(adres, [stop]),
    'Moda Caddesi, Caferağa Mahallesi, Kadıköy. En yakın durak Fabrikalar, 80 metre.',
  );
});

test('300 metreden uzak durak söylenmez', () => {
  assert.equal(stopSentence([{ ...stop, mesafe_m: 301 }]), '300 metre içinde durak yok.');
  assert.equal(whereSentence(null, null), 'Adresini bulamadım. Durak bilgisini alamadım.');
});

test('şikayet durumu cümlesi', () => {
  const complaint = { id: 1046, baslik: 'x', durum: 'onaylandi' as const, ekip: 'Yol Bakım', updated_at: '' };
  assert.equal(statusSummary([complaint]), '1046 numaralı şikayetin onaylandı, Yol Bakım ekibine iletildi.');
  assert.equal(statusSummary([]), NO_COMPLAINTS);
});
