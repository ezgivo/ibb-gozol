# 08 · Demo readiness and deployment docs
Model: sonnet · Effort: medium · After: 05, 06, 07 · Mode: direct

<context>Makes the build demo-safe and installable. Read: plan/PROJECT.md G9, K10, "Bitti tanımı"; all handoffs.</context>
<task>Hide anything half-done, make every error path speak Turkish, and write the exact setup/deploy/install docs.</task>
<inputs>The docs/ files already exist (moved from the rehearsal): update them to match the code actually built, don't rewrite from scratch. render.yaml, README.md, docs/SETUP-EZGI.md (accounts and keys checklist), docs/MAC-IOS.md (Xcode 26.4+ on macOS Tahoe 26.2+, development build not Expo Go, Personal Team, Developer Mode, `npx expo run:ios --device`, Release build, trusting the certificate, 7-day limit, troubleshooting), docs/DEMO.md (3-minute script, test photos, wake the Render backend first). Icon/splash: keep Expo defaults unless a design is provided.</inputs>
<limits>Ask first: deploying to Render/Railway, entering real keys anywhere.</limits>
<output>Docs above + any small code fixes found while walking every error path.</output>
<check>`scripts/check.sh all` passes; grep the app for English user-facing strings (none); every Pressable has accessibilityLabel.</check>
