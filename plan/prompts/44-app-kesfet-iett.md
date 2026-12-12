# 44 · App: KEŞFET button, Keşfet screen and İETT Canlı
Model: sonnet · Effort: high · After: 43 · Executor: Claude Code

<context>Extra features live behind a third, smaller KEŞFET button so the main two stay huge; swiping right also opens it for sighted users (VoiceOver users use the button). Mockup artboards "F2 · Ana ekran: 3 buton", "F2 · Keşfet", "F2 · İETT Canlı". Read: plan/PROJECT.md G2, G28, G29; handoffs of 06, 43.</context>
<task>Add the KEŞFET button and swipe, the Keşfet screen (5 entries), and the İETT Canlı screen.</task>
<inputs>
- Home: YARDIM İSTE / İBB ARA keep their order and colours; add KEŞFET (white, black text, ≥ 88 pt tall, full width, concentric bottom corners) — all three still fill ~80 % of the screen. Horizontal swipe right on the camera area (react-native-gesture-handler if already present, else PanResponder) opens /kesfet; it must not trigger when VoiceOver is on (VoiceOver owns gestures). Voice command "keşfet" in /assist opens it too.
- /kesfet: entries İETT Canlı (yellow, biggest), Neredeyim?, Şikayetlerim, Engelsiz rotalar, Sesli gezi rotaları; each a BigButton with a short subtitle that is also its accessibilityHint. Entries whose step is not done yet are hidden (no half features). Escape/back works.
- /iett: readLocation() → GET /iett/nearby → list of up to 3 stops (first selected) → GET /iett/arrivals → speak arrivals_sentence via say(); list rows "500T · 4 dk"; disruption box with role alert; TEKRAR OKU button; auto-refresh every 30 s while focused (announce only changes). No stop within 500 m → "500 metre içinde durak bulamadım."
</inputs>
<limits>Do not change the home screen beyond adding KEŞFET.</limits>
<output>app/src/app/{index,kesfet,iett}.tsx, lib/iett.ts (+ tests for formatting), api.ts.</output>
<check>`scripts/check.sh app` passes; tests: arrival rows format, empty-state sentence, swipe handler disabled when the screen reader is on.</check>
