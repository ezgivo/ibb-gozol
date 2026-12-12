# 54 · İBB Ara: recorded announcement and haptics
Model: sonnet · Effort: medium · After: 53 · Executor: Claude Code (+ ElevenLabs key on the Mac for one MP3)

<context>Faz 3 item 3. Today the "calling" state uses /tts at call time and gives no tactile feedback. Read: plan/PROJECT.md G39, K17; handoffs of 09, 42, 53; app/src/app/call.tsx; app/src/lib/{speaker,a11y}.ts.</context>
<task>Play a bundled "İBB destek aranıyor" announcement while waiting, add WhatsApp-like haptics for join/end, and speak short reconnect notices, without disturbing LiveKit audio.</task>
<inputs>
- Generate "İBB destek aranıyor." once with the current ElevenLabs voice (Deniz, K17) and model, via a small script that reads ELEVENLABS_API_KEY from backend/.env on the Mac (never commit the key). Save as app/assets/sounds/ibb-aranıyor.mp3 (ASCII file name: ibb-araniyor.mp3) and bundle it. If no key is available on the Mac, stop with NEEDS_INPUT (options: Ezgi adds the key to backend/.env / use the iOS voice for now).
- VoiceOver off: as soon as the call enters the waiting state, play the file from the device (no /tts request). VoiceOver on: use the system announcement (announceForAccessibility) instead.
- Do not change LiveKit's audio session or output route while playing (no setAudioModeAsync calls that override it; check expo-audio + @livekit/react-native docs). Stop the announcement immediately when staff joins or the call ends. Mic and location warnings stay separate messages.
- Haptics (expo-haptics): one short light pattern when staff really joins, a different one when an established call ends. Waiting, reconnecting and repeated identical states never trigger extra haptics (track the last state).
- Temporary connection loss: one short spoken notice "Bağlantı yeniden kuruluyor."; cut it as soon as the connection is back. Permanent loss: say once that the call ended.
- Pure state helper (call state → which sound/haptic, once) with tests.
</inputs>
<limits>No new deps (expo-audio, expo-haptics are installed). Destructive end still asks for confirmation.</limits>
<output>app/assets/sounds/ibb-araniyor.mp3, the generator script (e.g. backend/scripts/make_announcement.py), app/src/app/call.tsx, app/src/lib/call-feedback.ts + tests.</output>
<check>`scripts/check.sh app` passes; tests: first waiting state plays the bundled file and makes no /tts request; VoiceOver on uses the announcement; join and end each give one distinct haptic; reconnect/repeated states give none; staff join or end cuts the announcement; reconnect notice is cut when connection returns. Acceptance on the iPhone (M3): announcement starts without /tts, haptic felt with the mic on, both sides hang up separately, a brief connection drop is tried, call audio is not disturbed.</check>
