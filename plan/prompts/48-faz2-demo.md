# 48 · Faz 2 demo readiness
Model: sonnet · Effort: medium · After: 40, 41, 42, 44, 45, 46, 47 · Executor: Claude Code

<context>Final pass before the jury demo (13 Dec). Read: plan/PROJECT.md "Bitti tanımı (Faz 2)", G2, G17; all Faz 2 handoffs; docs/A11Y-TESTS.md.</context>
<task>Hide anything that does not work, re-run the accessibility audit on the new screens, update docs/DEMO.md with the Faz 2 script, and make sure the faz2 branch is ready to merge.</task>
<inputs>Demo script (≤ 4 min): onboarding profile → YARDIM İSTE at a stop sign → "500T ne zaman gelir?" → complaint about a broken pavement → desk approves (pin on map) → "Şikayetim ne oldu?" → KEŞFET › İETT Canlı → Sesli gezi rotası (dinle) → İBB ARA. Add A11Y-TESTS rows for the new screens (B20+).</inputs>
<limits>Ask first: merging faz2 into main (it deploys to Render).</limits>
<output>docs/DEMO.md, docs/A11Y-TESTS.md, small fixes.</output>
<check>`scripts/check.sh all` passes; CI green on the faz2 PR; no English UI strings; every new Pressable has label + hint.</check>
