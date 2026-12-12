# 09 · Faz 2: voice conversation mode (follow-up questions)
Model: sonnet · Effort: medium · After: M1 · Mode: plan-first

<context>After the first answer, the user keeps talking about the same scene ("Peki son kullanma tarihi ne?"). Read: plan/PROJECT.md G12, K11, K8; handoffs of 02 and 03. Only start once the M1 device test has passed.</context>
<task>Add multi-turn follow-ups: after an answer is spoken, listen again (tr-TR, on-device recognition) and send the follow-up with the same photo and the short history; speak the answer. Propose a short plan first and wait for my OK.</task>
<inputs>
- backend: `POST /describe` accepts an optional `gecmis` form field (JSON list of {soru, metin}, at most 4 turns, each truncated). Same router, critical and confidence rules apply to each turn. No new endpoint unless the plan shows a reason.
- app: keep the resized photo in memory (not on disk longer than needed; delete when the conversation ends or after 2 minutes idle). A "Devam sor" big button plus automatic re-listen after the answer; "Yeni fotoğraf" starts over. Saying "tamam", "teşekkürler" or "bitti" ends the conversation. VoiceOver: announce state changes; no overlapping speech (K8).
- No extra API keys; real-time LiveKit voice agent is out of scope.
</inputs>
<limits>Out of scope: realtime voice agents, conversation storage on the server, offline LLM.</limits>
<output>Updated backend/main.py, describe.py, schemas.py, tests; app/src/app/index.tsx, app/src/lib/*, tests.</output>
<check>`scripts/check.sh all` passes; backend tests cover history truncation and a critical follow-up; app intent tests cover the end-of-conversation phrases.</check>
