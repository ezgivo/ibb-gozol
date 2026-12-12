# 34 · Faz 4: Android version
> Faz 4 is ON HOLD: /next does not start it until Faz 3 (steps 50–57, 22, M30, M31, M3) is done.
Model: sonnet · Effort: high · After: M2, M3 · Executor: Claude Code · Mode: plan-first

<context>Most users in Türkiye use Android; Expo makes the port mostly configuration. Read: plan/PROJECT.md G24, G2.</context>
<task>Build and test the app on Android with TalkBack, list what differs (speech recognition, Magic Tap has no TalkBack twin, location, LiveKit), propose fixes, wait for Ezgi's OK, then apply.</task>
<inputs>app.json android section, `npx expo run:android`, docs/A11Y-TESTS.md adapted for TalkBack.</inputs>
<limits>Ask first: Google Play developer account (paid).</limits>
<output>app.json android config, platform-specific fixes, docs/A11Y-TESTS.md TalkBack column.</output>
<check>`scripts/check.sh app` passes; on an Android phone with TalkBack the main flows in docs/A11Y-TESTS.md pass.</check>
