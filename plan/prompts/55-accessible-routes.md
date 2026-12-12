# 55 · Engelsiz Rotalar: 8 sample routes and Google Maps
Model: sonnet · Effort: high · After: 54 · Executor: Claude Code (pins checked on a map from the Mac)

<context>Faz 3 item 4. Faz 2 has one accessible route (Kadıköy İskele → Moda) in backend/data/routes.json and screens /rotalar, /rota/[id]. İBB will define the real accessibility data later. Read: plan/PROJECT.md G40; handoffs of 47, 53; app/src/app/{rotalar.tsx,rota/[id].tsx}; app/src/lib/{routes,geo}.ts.</context>
<task>Show 8 sample accessible routes sorted by distance, with the demo route Tech İstanbul Kayışdağı → M8 Kayışdağı station accessible entrance, a short spoken summary, and Google Maps hand-off.</task>
<inputs>
- Data: 8 routes in Istanbul (keep Kadıköy İskele → Moda; exactly one in Kayışdağı = the demo route; others in well-known places). Each: id, ad, baslangic {ad, lat, lng}, varis {ad, lat, lng}, optional yuruyus_dk only when verified, notes. Mark every field not verified on site with `dogrulandi: false`; the app never reads unverified site details as facts (say "bilgi henüz doğrulanmadı" or leave them out).
- Demo route pins: find Tech İstanbul (Kayışdağı) and the M8 Kayışdağı station accessible entrance (elevator / step-free entrance) in OpenStreetMap (Nominatim/Overpass from the Mac); show both pins on an OSM map link in the handoff so Ezgi can confirm. If the accessible entrance cannot be identified, use the station node and say so.
- Keşfet list: sorted by straight-line distance from the user to each route's start, nearest first; the list still opens without location (original order, no distances).
- Route detail: short spoken summary: where the user is, start, destination, approximate straight-line distance to the start ("başlangıca kuş uçuşu yaklaşık 300 metre"). Add walking time only if verified. Never present straight-line distance between points as a walking time.
- Buttons: "Google Maps'te Aç" = free Maps URL (https://www.google.com/maps/dir/?api=1, travelmode=walking) current location → route start (waypoint) → destination; if the user is already at the start (≤ ~50 m), go straight to the destination. Check the Maps URLs docs for waypoint support on iOS; if the waypoint is not kept on the iPhone, show two buttons instead: "Başlangıca Git" and "Rotayı Başlat". Also "Toplu taşımayla başlangıca git" (travelmode=transit to the start).
- Hide the Faz 2 "Yürüyerek" clock-direction mode for these routes if it is not verified (no half features).
</inputs>
<limits>No paid APIs, no Google API key. No claim that a route is certified accessible.</limits>
<output>backend/data/routes.json (+ Pydantic model/tests), app/src/app/{rotalar.tsx,rota/[id].tsx}, app/src/lib/{routes,maps}.ts + tests.</output>
<check>`scripts/check.sh all` passes; tests: sorting by distance, list without location, Maps URL with waypoint, direct URL when at the start, transit URL, no walking time without verification. Acceptance (M3): at the venue the Kayışdağı route is first; Google Maps opens the right start and the right entrance; if the single-link waypoint works, the order is checked on the map.</check>
