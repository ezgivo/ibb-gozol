# 31 · Faz 3: flood and electrical risk warning
Model: sonnet · Effort: high · After: M2 · Executor: Claude Code · Mode: plan-first

<context>Event dataset "Su Baskını ve Elektrik Riski": warn blind users about flooded streets or exposed electrical risk near them. Scope is still open. Read: plan/PROJECT.md G21.</context>
<task>Inspect the dataset, propose how it is used (spoken warning on app open / when YARDIM İSTE is used near a risk point, plus the camera seeing water on the ground), wait for Ezgi's OK, then build.</task>
<inputs>The dataset files Ezgi provides (path in the handoff), the caller location flow from 08/09.</inputs>
<limits>Never claim an area is safe; only warn about known risks.</limits>
<output>backend/risk.py + data, /assist integration, tests.</output>
<check>`scripts/check.sh backend` passes; a location inside a known risk area gets the Turkish warning in the first answer.</check>
