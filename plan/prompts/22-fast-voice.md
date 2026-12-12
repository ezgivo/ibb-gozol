# 22 · Faz 2: faster answers (streaming + sentence-by-sentence speech)
Model: sonnet · Effort: medium · After: M1 · Executor: Claude Code

<context>Blind users wait in silence while Claude answers; speaking the first sentence early cuts perceived latency. Read: plan/PROJECT.md G4, G5, G18, K8; handoffs of 02, 07 and the M1 timing notes.</context>
<task>Stream /assist answers and start speaking the first sentence while the rest arrives; measure time-to-first-word before and after.</task>
<inputs>
- backend: `POST /assist/{id}/ask?stream=1` returns Server-Sent Events: `{"type":"sentence","text":...}` events, then one `{"type":"done", ...AssistResponse}`. Use the SDK streaming API (check the claude-api skill) with a plain-text answer followed by the structured fields, or a fast Haiku plain stream + a parallel structured call; pick the simpler that keeps G5/G6 rules and say which in the handoff.
- app: read the stream (fetch + ReadableStream or react-native-sse if fetch streaming is unavailable on RN; prefer no new dep), queue sentences into `say()`; VoiceOver path announces sentence by sentence without overlap.
- Log time-to-first-sentence and total time; show both in the backend log.
</inputs>
<limits>Out of scope: realtime speech-to-speech (step 30).</limits>
<output>backend/assist.py, main.py, tests; app/src/lib/{api,assist}.ts, assist.tsx.</output>
<check>`scripts/check.sh all` passes; a backend test parses the SSE stream into ≥ 2 sentences + done; on the device time-to-first-word < 3 s for a simple scene (record in handoff).</check>
