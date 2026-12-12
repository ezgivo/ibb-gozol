# M2 · Faz 2 on the iPhone (Ezgi)
Model: — · Effort: — · After: 48, M1 · Executor: Ezgi on the Mac (Claude Code can run the commands)

<context>Device check of everything new before the demo. Read: docs/DEMO.md, docs/A11Y-TESTS.md (B20+).</context>
<task>Rebuild the development build, run the Faz 2 demo script twice (VoiceOver on and off) and the new A11Y rows; note failures.</task>
<inputs>`cd app && npx expo run:ios --device`; ELEVENLABS_API_KEY set on Render; faz2 merged to main (Render deploy) or EXPO_PUBLIC_API_URL pointing at a local backend.</inputs>
<limits>No paid plans.</limits>
<output>Results in plan/status.js handoff; each failure listed in `open`.</output>
<check>The demo script completes twice without help.</check>
