# M31 · iPhone: İETT from the phone + conversation timing (Ezgi)
Model: — · Effort: — · After: 53, M30 · Executor: Ezgi with iPhone + Mac (Claude Code runs the commands)

<context>Device checks for Faz 3 items 1 and 2. The result decides whether step 22 (streaming first sentence) is needed. Read: handoffs of 50–53; plan/PROJECT.md G37, G38.</context>
<task>Build the app on the iPhone and run the İETT and conversation acceptance tests; record what was seen.</task>
<inputs>
- Build: Release build by cable (`cd app && npx expo run:ios --device --configuration Release`; Node 22 on PATH). Backend: Render after Ezgi merges, or EXPO_PUBLIC_API_URL to the Mac's backend.
- İETT (Wi-Fi and mobile data): one real stop and line through Keşfet › İETT Canlı, Neredeyim? and Yardım İste ("<hat> ne zaman gelir?"); flight mode once for the error sentence. Note the data source (official ETA or computed "yaklaşık").
- Listening: short sentence, natural pause, long speech, no speech, back-to-back turns; KONUŞ while the AI speaks. Note cut words, double sends, stale events.
- Timing: 5 simple turns; record end of speech → first audio (median and worst) from the debug summary.
- M2 follow-up (Ezgi, 12 Dec, VoiceOver off): İETT was unreachable and some announcements used the old robotic iOS voice. On this build re-check all three İETT flows (Keşfet › İETT Canlı, Neredeyim?, Yardım İste) and list which announcements still use the iOS voice instead of ElevenLabs (with the screen and sentence); record the result in M2's and M31's handoffs.
</inputs>
<limits>No code changes here; failures go to `open` and are fixed by a follow-up step.</limits>
<output>plan/status.js: M31 handoff; `metrics` rows "İETT veri kaynağı", "İETT iPhone Wi-Fi", "İETT mobil veri", "Konuşma bitimi → ilk ses (medyan / en kötü)", "Dinleme testleri"; anything not seen on the device stays "doğrulanmadı". One line in plan/LOG.md.</output>
<check>Every metric row has a device result or "doğrulanmadı". If first audio > 4 s mostly because of the model wait, say "22 gerekli" in the handoff; otherwise "22 gerekmedi".</check>
