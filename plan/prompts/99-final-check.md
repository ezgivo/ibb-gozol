# 99 · Independent final check
Model: sonnet · Effort: medium · After: 08 · Mode: direct

<context>A fresh look that compares the result with the spec. Read: plan/PROJECT.md (all G items and "Bitti tanımı"); plan/status.js handoffs.</context>
<task>Verify each requirement G1–G11 against the code and report only correctness and requirement gaps, not style.</task>
<inputs>The repo. Use the step-checker agent for running checks; read files only where a requirement points.</inputs>
<limits>Do not refactor. Fix only clear bugs that break a requirement, each with a test where possible.</limits>
<output>A table in the chat: requirement · status (OK / gap) · evidence (file:line or command). Update plan/status.js `open` with any gap.</output>
<check>`scripts/check.sh all` passes and GitHub Actions CI is green on the latest commit (`gh api repos/{owner}/{repo}/commits/HEAD/check-runs`).</check>
