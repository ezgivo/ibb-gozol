# 47 · Spoken tourist routes and an accessible route
Model: sonnet · Effort: high · After: 44, 42 · Executor: Claude Code (+ Ezgi reviews the texts)

<context>Keşfet entries "Sesli gezi rotaları" and "Engelsiz rotalar". Content is written by Claude and reviewed by Ezgi; real turn-by-turn accessible navigation is Faz 3 (step 35). Read: plan/PROJECT.md G33, G34; handoffs of 42, 44.</context>
<task>Write the route content as data, and build a route screen that guides stop to stop and reads each stop's introduction.</task>
<inputs>
- backend/data/routes.json (served by `GET /routes`): two tourist routes — Sultanahmet (Sultanahmet Meydanı → Ayasofya → Yerebatan Sarnıcı → Sultanahmet Camii) and Kadıköy (İskele → Kadıköy Çarşı → Moda Sahili) — each stop {ad, lat, lng, tanitim (2–3 short Turkish sentences, facts only from well-established sources; no opening hours or prices)}; one accessible route Kadıköy İskele → Moda Sahili with steps {tarif, mesafe_m, notlar: rampa / hissedilebilir yüzey / merdiven yok / yaya geçidi sesli}. For the accessible route, query OpenStreetMap once (Overpass, from the Mac: footways with `tactile_paving`, `kerb`, `wheelchair`, `incline` in that area), summarise what exists, fill gaps by hand and mark hand-made steps in a `kaynak` field.
- App /rota/[id]: "Rotayı dinle" mode (reads every stop in order with say(), next/previous buttons) and "Yürüyerek" mode (location every 5 s + heading from expo-location: "Ayasofya, 120 metre, saat 2 yönünde"; within 25 m → read tanitim once). Texts go through /tts so they use the ElevenLabs voice (cache warms on first play).
- Put a short list of the texts in the handoff for Ezgi to review; do not block on it.
</inputs>
<limits>No claims that a route is certified accessible: say "rampa ve hissedilebilir yüzey bilgisi OpenStreetMap'ten".</limits>
<output>backend/data/routes.json, main.py, tests; app/src/app/rota/[id].tsx, rotalar.tsx, lib/geo.ts (+ tests for distance/clock direction).</output>
<check>`scripts/check.sh all` passes; geo tests: clock direction for 4 bearings, distance within 1 %; routes.json validates against a Pydantic model.</check>
