# 99 · Independent final check (Faz 1)
Model: sonnet · Effort: medium · After: 10, 01 · Executor: Claude Code

<context>A fresh look that compares the result with the spec before the phone test. Read: plan/PROJECT.md (G1–G14 and "Bitti tanımı"); plan/status.js handoffs.</context>
<task>Verify each requirement G1–G14 against the code and report only correctness and requirement gaps, not style.</task>
<inputs>The repo. Use the step-checker agent for running checks; read files only where a requirement points.</inputs>
<limits>Do not refactor. Fix only clear bugs that break a requirement, each with a test where possible.</limits>
<output>A table in the chat: requirement · OK / gap · evidence (file:line or command). Add any remaining gap to plan/status.js `open`.</output>
<check>`scripts/check.sh all` passes and GitHub Actions CI is green on the latest commit (`gh api repos/ezgivo/ibb-gozol/commits/HEAD/check-runs`). Render `/health` of gozol-api returns ok:true with ai_mock false.</check>
