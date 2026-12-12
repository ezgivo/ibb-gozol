# 52 · Yardım İste: end of listening (faster, without cutting words)
Model: sonnet · Effort: high · After: 51 · Executor: Claude Code

<context>Faz 3 item 2, part 1. Today listening waits up to 8 s of silence (K10), which makes every turn slow. Read: plan/PROJECT.md G38, K10, K20; handoffs of 07, 42; app/src/lib/{listen,speaker,speech-timing,a11y}.ts; app/src/app/assist.tsx.</context>
<task>Close the user's turn as soon as they stop talking, keep every word, never mix turns, and let KONUŞ interrupt the AI.</task>
<inputs>
- Endpointing rules: user has not spoken yet → wait about 8 s. Once speech starts, follow interim results; close the turn after ~1.2 s of silence since the last meaningful speech event (a new or longer transcript, not a repeated identical one). A reliable final result → process at once. Hard cap: 11 s from listening start. Put the numbers in one constants object.
- Session safety: tag each recognition session with an id; ignore events from an older session (late "result"/"end"/"error"). One question is sent exactly once per turn (guard against final + silence timer both firing).
- Measure the real iOS event order (start, interim results, final, end, error) with a debug log behind a flag (off in Release) so M31 can record it; write what you expect in the handoff.
- Barge-in: when the AI is speaking and the user presses KONUŞ, stop the current audio (ElevenLabs player and iOS speech) immediately and open the microphone. Normal auto-listen after the AI's follow-up question must still work.
- Make the endpointing logic a pure function/state machine with tests (fake clock).
</inputs>
<limits>Keep tr-TR on-device recognition (expo-speech-recognition). No new deps. VoiceOver path: no overlap between VoiceOver speech and the microphone.</limits>
<output>app/src/lib/listen.ts (+ new pure module, e.g. endpoint.ts) + tests; app/src/app/assist.tsx; app/src/lib/speaker.ts.</output>
<check>`scripts/check.sh app` passes; tests cover: short sentence, natural pause shorter than 1.2 s keeps listening, long speech hits the 11 s cap, no speech ends at ~8 s, back-to-back turns, stale event from the previous session ignored, final + timer sends once, KONUŞ during AI speech stops audio. Device run of these cases is M31.</check>
