# Step 35 plan: real accessible walking navigation (proposal, awaiting Ezgi's OK)

Date: 2026-12-12. Status: research done, no application code written.

## 1. Engine: Valhalla, pedestrian costing, `type: "blind"`

Why Valhalla over OSRM / GraphHopper / openrouteservice:
- Valhalla's pedestrian costing has a built-in `type: "blind"` mode. It adds blind-oriented maneuvers:
  "Rıhtım Caddesi üzerindeki trafik ışıklarından geçin", "Tavus Sokağı hizasından geçin" (cross-street landmarks).
- Turkish instructions out of the box (`language: "tr-TR"`), incl. `verbal_pre_transition_instruction` ready for TTS.
- Options we need: `step_penalty` (avoid highway=steps), `max_grade` (avoid steep incline), `use_ferry: 0`.
- OSRM: profile changes need a rebuild of the graph (Lua profile), no Turkish blind mode. Rejected.
- GraphHopper: custom models can block steps, but the hosted API needs a key/account; Turkish instructions exist
  but no blind landmarks. Second choice.
- openrouteservice: wheelchair profile with hard `avoid_features: steps` and kerb/incline limits; needs an
  account + key (free 2000 req/day). Fallback if Valhalla public server is unavailable.

## 2. What was actually verified (12 Dec 2026, from Ezgi's Mac)

- FOSSGIS public Valhalla (https://valhalla1.openstreetmap.de/route) answers, no key, Turkish text.
- Kadıköy İskele → Moda Sahili (end of step 47 route): 1.75 km, 23 min. Default mode = 19 maneuvers;
  blind mode = 37 maneuvers with traffic lights and cross streets. Same corridor as the hand-checked step 47
  route (Muvakkıthane → Mühürdar → Moda Caddesi).
- GOTCHA: without `use_ferry: 0` the route went 12.7 km via the Kadıköy–Kabataş ferry. Must always send it.
- Step avoidance: around steps way 236009677 the default route (208 m) uses the steps; blind +
  `step_penalty: 43200` + `max_grade: 8` goes around (340 m, no steps). Way 710564590: 173 m → 349 m.
  `step_penalty` is a penalty, not a hard ban: if no alternative exists, steps can still appear.
- Overpass API: overpass-api.de refused our IP ("permanently banned"), two mirrors were broken. Data was
  counted from an OSM API extract instead (bbox 29.017,40.980 – 29.035,40.995, Kadıköy centre → Moda).

### Kadıköy OSM data quality (counted, 991 walkable ways, 106 crossing nodes)
| Tag | Count | Verdict |
|---|---|---|
| highway=steps | 33 ways (24 with handrail, 17 with ramp, 12 step_count) | good: steps are mapped |
| incline | 34 ways | partial (mostly on steps) |
| surface | 532 / 991 ways | fair |
| sidewalk / footway=sidewalk | ~129 / 126 | partial |
| wheelchair | 19 ways | poor |
| tactile_paving | 12 ways, 1 crossing (=no), 1 node | almost none |
| kerb | 1 node (lowered), 0 on crossings | none |
| crossing type | 79 / 106 (21 traffic_signals) | good |
| traffic_signals:sound | 14 (13 yes) | partial, useful |

Conclusion: we CAN reliably avoid steps; we CANNOT promise tactile paving or lowered kerbs. Spoken
disclaimer stays (same as step 47 `uyari`).

### Assumed, not verified
- Render (Frankfurt) can reach valhalla1.openstreetmap.de (only İETT is blocked so far). Test with a
  `/nav/ping` like `/iett/ping`.
- FOSSGIS fair-use policy allows low-volume demo traffic (no SLA, must send our User-Agent, no bulk).
- Self-hosted Valhalla Istanbul tiles fit ~1–2 GB RAM/disk (Geofabrik Turkey extract cut to Istanbul).
- expo-location `geocodeAsync` (Apple, free, no key) resolves Turkish spoken place names in Kadıköy well.

## 3. Hosting and cost options
- A (recommended for demo): backend proxies FOSSGIS public Valhalla. Cost 0 TL. Risk: no SLA, rate limits.
  Mitigation: cache the demo route response (Kadıköy İskele → Moda) in backend/data as fallback.
- B: self-host Valhalla (Docker `ghcr.io/valhalla/valhalla-scripted`, Istanbul extract) on Render.
  Free tier (512 MB, sleeps, no disk) is not enough; Standard ~25 USD/month. PAID → ask first.
- C: openrouteservice free key (account needed, Ezgi creates it; key in backend/.env only). Fallback only.

## 4. Build plan (after OK)
Backend (FastAPI, httpx already present):
1. `POST /nav/route {from:{lat,lng}, to:{lat,lng}}` → Valhalla pedestrian, `type: blind`, `use_ferry: 0`,
   `step_penalty: 43200`, `max_grade: 8`, `language: tr-TR`.
2. Post-check: call Valhalla `/trace_attributes` on the shape; if any edge `use == "steps"`, say so in the
   step's notes ("Bu yolda merdiven var") instead of hiding it.
3. Map maneuvers → step 47 `adimlar` shape (`tarif`, `mesafe_m`, `notlar`, `lat`, `lng`) so
   `routePoints()` and the /rota walking screen are reused. Notes from OSM where Valhalla gives them
   (traffic lights); fixed disclaimer `uyari`.
4. `GET /nav/ping`, timeouts (8 s), clear Turkish errors; pytest with a recorded Valhalla response
   (no network in tests).
App (Expo):
5. New entry "Yol tarifi" on the Keşfet/Rotalar screen: speak the destination (existing `useListen`),
   `Location.geocodeAsync` near current GPS, confirm by voice ("Kadıköy Moda Sahili, doğru mu?").
6. Reuse /rota walking mode: 25 m arrival, clock directions, `yolda` read on target change.
7. Off-route: > 40 m from the polyline for 10 s → announce "Yoldan çıktın, yeni rota hesaplanıyor" and
   re-request (max 1 per 30 s).
8. VoiceOver labels/hints, 64 pt targets, confirmation before ending navigation.
Check: Kadıköy İskele → Moda route without steps, spoken turn by turn on Ezgi's iPhone (needs M2 build).

## 5. Effort
~1 day: backend 3–4 h (incl. tests), app 4–5 h, device test with Ezgi 1–2 h (walk in Kadıköy or GPS
simulation in Xcode).
