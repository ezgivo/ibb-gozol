# M3 · Faz 3 on the iPhone (Ezgi)
Model: — · Effort: — · After: 57, M31 · Executor: Ezgi with iPhone + Mac (Claude Code runs the commands)

<context>Last check of Faz 3. Faz 4 stays on hold until this step is done. Read: docs/DEMO.md, docs/A11Y-TESTS.md (new rows), Faz 3 handoffs, plan/status.js `metrics`.</context>
<task>Run the Faz 3 demo on the physical iPhone twice (VoiceOver on and off) and record every result separately.</task>
<inputs>
- Build: Release by cable (`cd app && npx expo run:ios --device --configuration Release`).
- İETT: data source and one real stop/line (if not already recorded in M31).
- Conversation: end of speech → first audio on 5 simple turns (re-measure if step 22 changed it).
- İBB Ara: announcement starts without a /tts request; haptic felt with the mic on at staff join and at end; desk and phone each end the call once; a brief connection drop (Wi-Fi off/on) gives "Bağlantı yeniden kuruluyor." and it stops when back; call audio not disturbed.
- Engelsiz Rotalar: at the venue the Kayışdağı route is first; Google Maps opens the right start and the right entrance; record whether the single-link waypoint is kept on the iPhone.
- Betimlemeli Şehir Turları: one tour, Sesli Dinle with pause/repeat/previous/next; Google Maps ile Git.
- Voice commands of step 57.
- M2 follow-up: confirm again that the three İETT flows work and that no announcement falls back to the old robotic iOS voice while ElevenLabs is available (VoiceOver off); with VoiceOver on, VoiceOver speaks. Also run the VoiceOver-on demo that M2 skipped. Then mark M2 done with a note, or list what is still open.
</inputs>
<limits>No code changes here; failures go to `open` and get a follow-up step.</limits>
<output>plan/status.js: M3 handoff and every `metrics` row filled (results not seen on the device stay "doğrulanmadı"); one line in plan/LOG.md; a short Turkish summary to Ezgi.</output>
<check>The demo completes twice without help, or each failure is listed in `open`.</check>
