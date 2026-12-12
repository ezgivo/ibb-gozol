# 42 · Natural voice with ElevenLabs
Model: sonnet · Effort: medium · After: 99 · Executor: Claude Code (+ Ezgi adds the key on Render)

<context>The robotic iOS voice is replaced by a soft Turkish female ElevenLabs voice when VoiceOver is off. Ezgi has a Starter plan (40,000 credits): keep usage low. Read: plan/PROJECT.md G27, K8; handoffs of 06, 07.</context>
<task>Add a backend `/tts` endpoint with caching and make the app play it, falling back to the iOS voice.</task>
<inputs>
- Env: ELEVENLABS_API_KEY (secret, Render `sync: false`), ELEVENLABS_VOICE_ID (default `KAGDtM2gzDrjWlUp2KNe` "Deniz – Soft, Friendly Narrator"; alternatives in plan/PROJECT.md K17), ELEVENLABS_MODEL (default `eleven_flash_v2_5`; check the current ElevenLabs docs for the best low-latency multilingual model and note it in the handoff). Add them to render.yaml and backend/.env.example.
- backend/tts.py: `POST /tts {metin}` → audio/mpeg; text ≤ 600 chars; in-memory LRU cache (200 entries) keyed by voice+model+text; httpx call to `https://api.elevenlabs.io/v1/text-to-speech/{voice_id}` with `xi-api-key`, `output_format=mp3_44100_64`; 503 Turkish `{mesaj}` when no key (app falls back). Rate limit 60/min per client. Pre-warm the cache at startup with the fixed phrases (greeting, "Dinliyorum", errors) only if the key is set.
- app: lib/a11y.ts `say()`: VoiceOver on → announce (unchanged, K8); else try `/tts` (3 s timeout) and play with `expo-audio` (`EXPO_OFFLINE=1 npx expo install expo-audio`), else expo-speech tr-TR. Playback respects the existing "never listen while speaking" rule (resolve when playback ends). Audio session: playAndRecord + defaultToSpeaker so the mic still works.
- Human: Ezgi adds ELEVENLABS_API_KEY on Render (gozol-api → Environment) — the runner stops and asks once the code is merged.
</inputs>
<limits>Never put the ElevenLabs key in the app. Ask first before any paid upgrade.</limits>
<output>backend/tts.py, main.py, config.py, render.yaml, .env.example, tests; app lib/a11y.ts, lib/api.ts, package.json.</output>
<check>`scripts/check.sh all` passes; backend tests (mocked httpx): cache hit makes no second call, no key → 503, > 600 chars → 413; app test: say() falls back to expo-speech when /tts fails.</check>
