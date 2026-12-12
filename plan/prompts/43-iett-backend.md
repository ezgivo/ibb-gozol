# 43 · Backend: İETT live data (nearby stops, arrivals, disruptions)
Model: sonnet · Effort: high · After: 99 · Executor: Claude Code (feasibility test on Ezgi's Mac)

<context>Ezgi's must-have for the jury. The İETT SOAP API needs no key and answered from Ezgi's Mac on 12 Dec (see plan/PROJECT.md K18 for the verified methods). It has no ETA method: arrivals are computed from live bus positions. Read: plan/PROJECT.md G28, K18; handoff of 02.</context>
<task>Add backend/iett.py and endpoints for nearby stops, live arrivals at a stop and disruptions, with caching that respects İETT's limits.</task>
<inputs>
- Reachability: add `GET /iett/ping` (one GetDurak_json call, returns ok + ms). Run it on Ezgi's Mac now; on Render it can only be checked after Ezgi merges faz2 (ask first, never deploy yourself). If Render cannot reach api.ibb.gov.tr, the fallback is a small TS client in the app that calls İETT directly (phones on Turkish networks reach it) with the same response shapes; write it only if the Render check fails, and record the outcome in the handoff.
- SOAP 1.1, namespace `http://tempuri.org/`, JSON variants: GetDurak_json (HatDurakGuzergah.asmx; all stops once at startup → in-memory list with lat/lng parsed from `POINT (lng lat)`), DurakDetay_GYY (ibb.asmx; ordered stops per line+direction, cache 24 h), GetHatOtoKonum_json (FiloDurum/SeferGerceklesme.asmx; live vehicles with `yakinDurakKodu`; this service allows 100 requests/hour → cache each line 60 s and cap at 80/h), GetDuyurular_json (UlasimDinamikVeri/Duyurular.asmx; TIP "Sefer" = cancelled trip, "Günlük" = detour; cache 5 min).
- Stop→lines map: built lazily from DurakDetay_GYY for lines near the user; also a script `backend/iett_index.py` that builds data/durak_hat.json once (run on the Mac, committed) so startup needs no crawl.
- ETA: for each vehicle on a line+direction whose nearest stop is before the target stop in DurakDetay order, ETA = stops between × 1.6 min (tune with one real observation; document it); keep the 3 soonest per line, max 5 overall; drop vehicles whose `son_konum_zamani` is older than 3 min.
- Endpoints: `GET /iett/nearby?lat&lng` → up to 3 stops within 500 m (name, direction `SYON`, distance m, code); `GET /iett/arrivals?durak=CODE` → [{hat, dakika, yon}] + uyarilar (announcements for those lines, short Turkish sentence each); `GET /iett/alerts?hat=500T`.
- Turkish speech helper: `arrivals_sentence()` → "500T 4 dakika, 29C 9 dakika sonra geliyor. 29C'nin 15.20 seferi iptal."
</inputs>
<limits>Never call api.ibb.gov.tr in tests: save real responses as fixtures (from the Mac) under backend/tests/fixtures/iett/. No Google Maps in this step (Faz 3, step 36).</limits>
<output>backend/iett.py, iett_index.py, data/durak_hat.json, main.py, tests/test_iett.py + fixtures.</output>
<check>`scripts/check.sh backend` passes; fixture tests: nearby returns ≤ 3 stops all ≤ 500 m sorted by distance; ETA ordering; stale vehicles dropped; a "Sefer" announcement appears in uyarilar; the 60 s cache prevents a second SOAP call. On the Mac or Render: one real /iett/arrivals call returns data (record in handoff).</check>
