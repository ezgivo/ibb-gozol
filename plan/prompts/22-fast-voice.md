# 22 · Faz 3 (conditional): speak the first sentence while the answer streams
Model: sonnet · Effort: medium · After: 53, M31 · Executor: Claude Code

<context>Faz 3 item 2, last part, and only if needed. Read M31's handoff and `metrics` in plan/status.js first. If M31 says "22 gerekmedi" (first audio mostly ≤ 4 s, or the model is not the main wait), make NO code changes: reply with a handoff "Gerekmedi: <M31 numbers>" and stop; the check below then passes. If M31 is "22 gerekli" (or M31 has no numbers and the backend log of step 53 shows the model wait > ~1.5 s on simple turns), do the task. Read: plan/PROJECT.md G18, G38, G5, G6; handoffs of 02, 07, 42, 52, 53.</context>
<task>Stream /assist answers and start speaking the first safe, complete sentence while the rest arrives; measure first audio before and after.</task>
<inputs>
- backend: `POST /assist/{id}/ask?stream=1` returns Server-Sent Events: `{"type":"sentence","text":...}` events, then one `{"type":"done", ...AssistResponse}`. Use the SDK streaming API (check the claude-api skill). Pick the simpler of: plain-text answer stream followed by the structured fields, or a fast Haiku plain stream + a parallel structured call; say which in the handoff.
- Safety: keep Haiku/Sonnet selection (G5), the critical traffic and medicine rules (G6), complaint and call suggestions. On a critical topic (traffic, medicine, money, or whenever the classifier may escalate to Sonnet) do NOT speak raw model text before the final checked answer: send sentences only after the final verdict for those turns. Only complete sentences are spoken (no half sentence at a chunk boundary).
- app: read the stream (fetch streaming on RN, else the simplest option; prefer no new dep), queue sentences into say() at the Yardım İste speed (1.12x); VoiceOver path announces sentence by sentence without overlap; the waiting notice of step 53 is cut by the first sentence.
- Log time-to-first-sentence and total time in the backend log and in the app timing summary of step 53.
</inputs>
<limits>Out of scope: realtime speech-to-speech (Faz 4, step 30).</limits>
<output>backend/assist.py, main.py, tests; app/src/lib/{api,assist}.ts, assist.tsx. (No output when skipped.)</output>
<check>Skipped: handoff starts with "Gerekmedi" and quotes M31's numbers; `git diff --stat` shows no app/backend changes. Done: `scripts/check.sh all` passes; a backend test parses the SSE stream into ≥ 2 sentences + done; a critical-topic test sends no sentence before the final answer; device time to first audio is re-measured in M3.</check>
