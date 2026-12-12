# 46 · AI chat answers bus questions with live İETT data
Model: sonnet · Effort: medium · After: 43 · Executor: Claude Code

<context>In YARDIM İSTE the user can ask "Bu duraktan 500T ne zaman gelir?". Read: plan/PROJECT.md G28, G5; handoffs of 02, 43. Use the claude-api skill for current tool-use syntax.</context>
<task>Give the /assist model a tool that returns live arrivals, and offer it when the camera sees a stop sign.</task>
<inputs>
- Tools: `iett_yakin_duraklar(lat, lng)` and `iett_gelen_otobusler(durak_kodu | durak_adi, hat?)` backed by iett.py; run the tool loop server-side (max 2 tool calls per turn), then produce the structured ModelTurn as today. The app sends `konum` (lib/location.ts readLocation()) with /assist calls; add it if missing.
- prompts.py: when a stop sign or bus stop is visible and İETT data is available, `devam_sorusu` may offer "Bu durağa gelecek otobüslere bakmamı ister misin?". If İETT is unreachable, never claim live data.
</inputs>
<limits>Keep Haiku-first/Sonnet escalation (G5).</limits>
<output>backend/assist.py, prompts.py, tests.</output>
<check>`scripts/check.sh backend` passes; test with a mocked client that requests the tool once: the tool result reaches the second call and the final metin contains the line and minutes.</check>
