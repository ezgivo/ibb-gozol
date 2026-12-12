# 36 · Faz 4: Google Maps transit fallback
> Faz 4 is ON HOLD: /next does not start it until Faz 3 (steps 50–57, 22, M30, M31, M3) is done.
Model: sonnet · Effort: medium · After: 43, M3 · Executor: Claude Code · Mode: plan-first

<context>If İETT live data is down, Google's Routes API gives scheduled (not live) transit times. It needs a billed Google Cloud key. Read: plan/PROJECT.md G36.</context>
<task>Propose the fallback (when it triggers, what is said: "tarifeye göre"), wait for Ezgi's OK and a key, then build it behind the same /iett endpoints.</task>
<inputs>Routes API computeRoutes with travelMode TRANSIT; field mask limited to transit details.</inputs>
<limits>Ask first: creating the Google Cloud key (billing).</limits>
<output>backend/transit_fallback.py, tests with fixtures.</output>
<check>With İETT mocked down, /iett/arrivals returns schedule-based times labelled as such.</check>
