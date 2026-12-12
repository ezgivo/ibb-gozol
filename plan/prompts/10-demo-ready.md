# 10 · Demo readiness: accessibility audit, error paths and docs
Model: sonnet · Effort: medium · After: 05, 08, 09 · Executor: Claude Code

<context>Makes the build demo-safe and installable before the phone test. Read: plan/PROJECT.md G1, G2, G11, G14, G17; docs/A11Y-TESTS.md, "Bitti tanımı"; all handoffs.</context>
<task>Audit accessibility and every error path, hide anything half-done, and update the setup/demo docs to match what was built.</task>
<inputs>
- A11y audit (fix what fails): every control has role + Turkish label + hint; ≥ 64 pt targets; focus lands on the first button on each screen; state changes announced; no speech overlap; Magic Tap and Escape work as specified; every Text inside a fixed-height button sets maxFontSizeMultiplier (grep), other text uses flexible layout; contrast pairs from G1 only.
- Walk docs/A11Y-TESTS.md: everything checkable in code (labels, hints, invert-colors on camera views, reduce motion, maxFontSizeMultiplier, Voice Control labels = visible text) is fixed now; for desk-web run axe-core via Playwright (C3) and keyboard-only flow (C1). Device-only rows stay for M1.
- grep for English user-facing strings in app/ and desk-web/ (none allowed).
- Docs (update, don't rewrite): README.md (new flow, desk-web, architecture), docs/SETUP-EZGI.md (keys, Render services from step 01, DESK_PIN), docs/MAC-IOS.md (Xcode 26.4+ on macOS Tahoe 26.2+, development build, Personal Team, Developer Mode, `npx expo run:ios --device`, Release build, trust certificate, 7-day limit, troubleshooting), docs/DEMO.md (3-minute script: help → follow-up → complaint → desk approve → İBB call with map; wake Render first). Remove volunteer-panel wording everywhere.
</inputs>
<limits>Ask first: deploying, entering real keys.</limits>
<output>Docs above + small code fixes found during the audit.</output>
<check>`scripts/check.sh all` passes; axe on desk-web reports 0 critical/serious violations; grep shows no Pressable without accessibilityLabel and accessibilityHint; no English UI strings; no "gönüllü"/"volunteer" left outside docs/GozOl-Proje-Plani.md.</check>
