# 35 · Faz 4: real accessible walking navigation
> Faz 4 is ON HOLD: /next does not start it until Faz 3 (steps 50–57, 22, M30, M31, M3) is done.
Model: opus · Effort: high · After: 47, M3 · Executor: Claude Code · Mode: plan-first

<context>Step 47 ships one hand-checked route. Real navigation means routing on OpenStreetMap with accessibility weights. Read: plan/PROJECT.md G35.</context>
<task>Propose (routing engine such as OSRM/GraphHopper/Valhalla with a pedestrian accessibility profile, hosting cost, Istanbul data quality), wait for Ezgi's OK, then build turn-by-turn spoken guidance.</task>
<inputs>OpenStreetMap tags tactile_paving, kerb, wheelchair, incline, highway=steps; step 47's geo helpers.</inputs>
<limits>Ask first: any paid hosting or API.</limits>
<output>Per the approved plan.</output>
<check>A route avoiding steps is produced between two Kadıköy points and spoken turn by turn on the device.</check>
