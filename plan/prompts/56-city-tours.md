# 56 · Betimlemeli Şehir Turları: 5 short historical tours
Model: sonnet · Effort: high · After: 55 · Executor: Claude Code (+ Ezgi reviews the texts later)

<context>Faz 3 item 5. Faz 2 has "Sesli gezi rotaları" (Sultanahmet, Kadıköy) with a step-by-step narration. Read: plan/PROJECT.md G41; handoffs of 47, 53, 55; backend/data/routes.json; app/src/app/{kesfet.tsx,rotalar.tsx,rota/[id].tsx}.</context>
<task>Rename the Keşfet entry to "Betimlemeli Şehir Turları" and offer five tours (Beyazıt, Sultanahmet, Galata, Üsküdar, Kadıköy) using the existing step narration.</task>
<inputs>
- Each tour: 3–5 stops; each stop: first a short description of the surroundings and the structure (what is around, size, materials, sounds), then one short, verified historical fact (well-established sources only, no opening hours or prices). Same text for everyone; listening works without location. Add a `kaynak` note per fact in the data (not read aloud).
- Tour detail: two main buttons: "Google Maps ile Git" opens a suitable meeting point of the first stop (walking, free Maps URL, reuse step 55's helper); "Sesli Dinle" starts the narration. While listening: Durdur/Devam, Tekrar dinle, Önceki durak, Sonraki durak; all accessible (role, Turkish label + hint, 64 pt).
- Narration voice speed 1.0x (tour use from step 53).
- Demo scope: fixed narration + map hand-off only. Remove/hide right-left directions, compass/heading, live camera description and profile-specific texts for tours.
- Put the stop texts in the handoff (short list) for Ezgi's review; do not block on it.
</inputs>
<limits>No new deps; no paid APIs.</limits>
<output>backend/data/routes.json (+ tests), app/src/app/{kesfet.tsx,rotalar.tsx,rota/[id].tsx} or a new tur screen, tests.</output>
<check>`scripts/check.sh all` passes; tests: 5 tours with ≥ 3 stops, every stop has description + fact + kaynak; Keşfet entry title is "Betimlemeli Şehir Turları"; controls move between stops and repeat; narration uses speed 1.0; no heading/compass code path in tours.</check>
