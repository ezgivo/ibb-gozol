# 53 · Yardım İste: faster answers and voice speed
Model: sonnet · Effort: high · After: 52 · Executor: Claude Code

<context>Faz 3 item 2, part 2. Goal: 3–4 s from end of speech to first audio on a simple turn, and an honest measurement of it. Read: plan/PROJECT.md G38, K17, K20; handoffs of 42, 45, 51, 52; app/src/app/assist.tsx; app/src/lib/{location,speaker,intent,answers}.ts; backend/tts.py, assist.py.</context>
<task>Remove avoidable waits in a Yardım İste turn, measure each stage, and set ElevenLabs speeds per use.</task>
<inputs>
- Location: start reading location in the background while listening; keep it in memory ~2 min. General chat does not wait for GPS. Refresh a stale (> 2 min) or low-accuracy fix only when the question is about the current position, a nearby stop or a route start. Complaint and call keep their current location behaviour.
- Known commands (Neredeyim?, Şikayetlerim, opening a screen such as İETT Canlı / Engelsiz Rotalar / Betimlemeli Şehir Turları, İBB'yi ara) are answered locally: no photo, no model call. Visual questions use a fresh camera frame. Keep answers short.
- While the first sentence is spoken, prepare the audio of the follow-up question (prefetch /tts) so it starts without a gap.
- Timing: measure separately end of speech → final text ready → photo uploaded → model answer → first audio starts. Log them in the app (debug flag) and in the backend log (sure_ms already exists); add a small helper that prints a one-line summary per turn for M31.
- Waiting notice: if the wait after end of speech passes 2 s, say one short status once ("Bakıyorum."). When the answer arrives, cut the notice; never overlap two sounds.
- ElevenLabs speed: Yardım İste 1.12x, complaint summary 1.05x, historical tour narration 1.0x (`voice_settings.speed`, check the current ElevenLabs API docs for the allowed range). /tts takes the speed (or a named use: `sohbet|sikayet|tur`); the cache key includes it. iOS fallback voice keeps working; VoiceOver on → VoiceOver speaks and respects the user's own rate.
- Write the measured numbers (from the Mac with the real backend) in the handoff; device numbers come in M31.
</inputs>
<limits>Keep Haiku/Sonnet selection, the critical traffic/medicine rules, complaint and call suggestions. Do not implement streaming here: that is step 22, which runs only if the model wait is still noticeable after this step and M31.</limits>
<output>app/src/app/assist.tsx, app/src/lib/{location,speaker,intent,api}.ts (+ timing helper) + tests; backend/tts.py, main.py, tests.</output>
<check>`scripts/check.sh all` passes; tests: known commands make no photo/model call; location cache reuse and refresh rules; /tts cache key differs by speed; waiting notice fires once and is cut by the answer; timing summary has all five stages. Handoff states the measured stage times.</check>
