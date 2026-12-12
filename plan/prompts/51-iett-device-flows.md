# 51 · İETT from the phone in Keşfet, Neredeyim? and Yardım İste
Model: sonnet · Effort: high · After: 50 · Executor: Claude Code

<context>Faz 3 item 1, part 2. Step 50 built the device İETT client (app/src/lib/iett/). Now every İETT question uses it, and the AI chat no longer depends on Render reaching İETT. Read: plan/PROJECT.md G37; handoffs of 44, 45, 46, 50; app/src/app/{iett,nerede,assist}.tsx; backend/assist.py (TOOLS loop).</context>
<task>Switch İETT Canlı, Neredeyim? (nearest stop) and the bus questions in Yardım İste to the device client; let the AI answer from structured data the phone sends.</task>
<inputs>
- İETT Canlı and Neredeyim? call the device client only (no /iett/* request to Render). Up to 3 nearby stops within 500 m; reading as before.
- Yardım İste: when the user's question is about buses/stops (local intent: hat number pattern like 500T/29C/M8…, "otobüs", "durak", "ne zaman gelir"), the app gets the data from the device client first (named line first) and sends it with /assist ask as a structured field, e.g. `iett: {durak:{kod,ad,yon,mesafe_m}, varislar:[{hat,dakika,yaklasik,yon}], uyarilar:[...], hata?:string}`. The backend uses this field in the prompt and does not call İETT itself (server İETT tools off by default, config flag to re-enable). The model must not state a time that is not in the data; with `hata` it says the short error sentence.
- Stop code from a sign: if the camera frame shows a stop sign and the model reads a stop code, the backend returns it in a structured field; the app validates it against the device index and only then uses it. Unknown code → ignore it.
- Direction: if a stop or line direction is ambiguous (two stops of the same name, both directions), ask the user one short question ("Hangi yön: Kadıköy mü, Üsküdar mı?") instead of guessing.
- Errors: data cannot be fetched → short spoken sentence, no times.
- Keep /iett/* backend endpoints for the desk and tests, but the app does not need them.
</inputs>
<limits>Keep Haiku/Sonnet selection, critical traffic/medicine rules, complaint and call suggestions unchanged. No new deps.</limits>
<output>app/src/app/{iett,nerede,assist}.tsx, app/src/lib/{api,intent}.ts, app/src/lib/iett/*; backend/assist.py, schemas.py, prompts.py, config.py, tests.</output>
<check>`scripts/check.sh all` passes; tests: bus intent triggers device fetch and the iett field is sent; backend with iett field makes no İETT call (mock) and never outputs a time absent from the data; unknown sign code ignored; ambiguous direction produces a question; error path speaks the short sentence. Acceptance (device, in M31): one real stop and line through Keşfet › İETT Canlı, Neredeyim? and Yardım İste, plus the error case (flight mode).</check>
