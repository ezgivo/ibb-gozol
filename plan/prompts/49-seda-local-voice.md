# 49 · Faz 2.1 test: free Turkish voice (Seda) running on Ezgi's Mac
Model: sonnet · Effort: medium · After: 48 · Executor: Claude Code + Ezgi's Mac · Mode: plan-first

<context>Experiment only, not part of the Faz 2 demo. Seda (open-source Turkish TTS, Apache-2.0, CPU-only, ~350 MB RAM, https://github.com/atasoglu/seda, model atasoglu/seda-tts-v0.1) could replace paid ElevenLabs speech. It runs on Ezgi's Mac, not on Render (512 MB free plan). Ezgi decides after listening whether it goes live. Read: plan/PROJECT.md G27, G37; handoff of 42.</context>
<task>Run Seda on the Mac behind a tunnel and add it as an optional middle step in the voice chain ElevenLabs → Seda → iPhone voice, switched off by default. Propose a short plan first and wait for Ezgi's OK.</task>
<inputs>
- tools/seda-server/ (outside app/ and backend/): tiny FastAPI app on the Mac using `sedalib` (onnxruntime, no PyTorch): `POST /tts {metin}` → audio (wav or mp3), shared-secret header `X-Seda-Token`. README with start commands (nvm/Python paths per memory of the Mac), `caffeinate` so the Mac stays awake.
- Tunnel: Cloudflare quick tunnel (`cloudflared tunnel --url http://localhost:8010`, no account) or ngrok; the URL changes per run, so it is entered as an env var.
- backend: env `TTS_ORDER` (default `elevenlabs`; test value `seda,elevenlabs` or `elevenlabs,seda`), `SEDA_URL`, `SEDA_TOKEN`. tts.py tries providers in order with a 2 s timeout each; same cache. Unset SEDA_URL = Seda skipped.
- Listening test: generate the same 5 demo sentences (greeting, scene description, İETT arrivals, complaint confirmation, a tourist stop text) with Deniz and Seda; put them side by side on one artifact page for Ezgi to compare.
</inputs>
<limits>Do not change the demo default (ElevenLabs). Ask first: changing env vars on Render. Work on branch `faz2.1`; PR to main only if Ezgi likes it.</limits>
<output>tools/seda-server/, backend/tts.py + config + tests, comparison page link in the handoff.</output>
<check>`scripts/check.sh backend` passes; backend tests (mocked): Seda first in TTS_ORDER is called first, a Seda timeout falls through to ElevenLabs, unset SEDA_URL skips Seda. On the Mac: one real /tts call through the tunnel returns audio in < 1.5 s.</check>
