# 20 · Faz 2: live İETT bus arrivals at a stop
Model: sonnet · Effort: high · After: M1 · Executor: Claude Code (the network test runs on Ezgi's Mac)

<context>Ezgi's must-have for the jury: when the camera sees a stop sign, offer and read the next buses live. Read: plan/PROJECT.md G15, S2; handoffs of 02 and 07.</context>
<task>Add a backend İETT client and wire it into /assist so the AI offers live arrivals only when data is available. Propose the data source after a quick feasibility check, then build.</task>
<inputs>
- Feasibility first (on Ezgi's Mac; api.ibb.gov.tr is blocked in the cloud env): İETT SOAP services on api.ibb.gov.tr (stop lookup by name/code, approaching buses by stop code) and data.ibb.gov.tr open datasets. Record which endpoint works in the handoff. If none answers on the event network, use clearly labelled sample data and never claim it is live.
- backend/iett.py: stdlib/httpx client, 5 s timeout, 30 s cache per stop; stop resolution from the stop name the model read (fold Turkish diacritics); tool for the model or a post-step that appends "X hattı 4 dakika, Y hattı 11 dakika sonra" when the user says yes to the offer.
- prompts.py: allow the offer "Bu durağa gelecek otobüslere bakmamı ister misin?" only when the stop is resolvable.
</inputs>
<limits>Do not call api.ibb.gov.tr in tests; use saved fixtures.</limits>
<output>backend/iett.py, assist.py/prompts.py updates, fixtures, tests; app needs no change unless the plan shows one.</output>
<check>`scripts/check.sh backend` passes; fixture-based test reads two arrivals for a known stop; on the Mac, one real call returns data (or the handoff says it does not).</check>
