# 30 · Faz 4: realtime voice conversation (LiveKit agent)
> Faz 4 is ON HOLD: /next does not start it until Faz 3 (steps 50–57, 22, M30, M31, M3) is done.
Model: opus · Effort: high · After: 22, M3 · Executor: Claude Code · Mode: plan-first

<context>Natural, interruptible conversation instead of listen → wait → speak turns. Read: plan/PROJECT.md G20; handoffs of 07 and 22.</context>
<task>Propose and then build a LiveKit voice agent that hears the user, sees periodic camera frames and answers with low-latency Turkish speech. Propose a short plan first (STT/TTS providers with Turkish quality, cost per minute, latency) and wait for Ezgi's OK.</task>
<inputs>LiveKit Agents framework (Python), the existing /assist prompts and rules (G5, G6), the app's existing LiveKit connection from step 09.</inputs>
<limits>Ask first: any paid STT/TTS provider or new API key.</limits>
<output>backend/agent/ (worker), app changes behind a setting "Canlı sohbet" until it is proven.</output>
<check>On the device: barge-in works (user can interrupt), first audio < 1.5 s, all G6 safety rules still apply (test with a medicine box and a crossing).</check>
