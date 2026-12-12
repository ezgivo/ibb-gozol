# 57 · Faz 3: accessibility, voice commands and final check
Model: sonnet · Effort: medium · After: 56, 22 · Executor: Claude Code

<context>Faz 3 item 6. Read: plan/PROJECT.md G2, G17, G42; all Faz 3 handoffs (50–56, 22, M30, M31); docs/A11Y-TESTS.md; docs/DEMO.md; app/src/lib/intent.ts.</context>
<task>Fix voice-command mappings, audit accessibility on all Keşfet screens, run regressions, and prepare the device run (M3).</task>
<inputs>
- Home keeps Yardım İste, İBB Ara and Keşfet. Check existing voice commands and fix the mappings: Engelsiz Rotalar, Betimlemeli Şehir Turları, yakın duraklar (İETT Canlı), şikayet durumu (Şikayetlerim), İBB'yi ara → each opens the right flow. Table-driven tests with several Turkish phrasings each.
- Every Keşfet entry and every button in its sub-screens: Turkish VoiceOver label + hint where needed, correct role, ≥ 64 pt touch target, visible focus, no overflow at the largest Dynamic Type size. VoiceOver speech and app audio never overlap (check new sounds from 53/54/56).
- "Complaints turning into temporary obstacles on routes" appears only as a future step in docs/DEMO.md (presentation), no code.
- Update docs/DEMO.md for the Faz 3 demo (İETT from the phone, faster chat, İBB Ara announcement + haptics, Kayışdağı route, a tour) and add A11Y-TESTS rows for new screens.
- Run `scripts/check.sh all` and the related regression tests (assist, complaint, call, İETT, routes).
- Prepare the result record: in plan/status.js `metrics`, make sure these rows exist with value "doğrulanmadı" until seen on the device: İETT veri kaynağı, İETT iPhone Wi-Fi, İETT mobil veri, Konuşma bitimi → ilk ses, Google Maps ara durak, İBB Ara anons, İBB Ara titreşim, VoiceOver açık demo, VoiceOver kapalı demo. Keep values already recorded by M30/M31.
</inputs>
<limits>No new features. Hide anything that does not work.</limits>
<output>app/src/lib/intent.ts + tests, small a11y fixes, docs/DEMO.md, docs/A11Y-TESTS.md.</output>
<check>`scripts/check.sh all` passes; voice-command tests pass; no English UI strings; every new Pressable has role + label + hint; metrics rows present.</check>
