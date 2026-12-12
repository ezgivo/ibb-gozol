# 05 · App: video call screen
Model: sonnet · Effort: medium · After: 03, 04 · Mode: direct

<context>The user side of the human fallback. Read: plan/PROJECT.md G5, K9; handoffs of 03 and 04.</context>
<task>Build app/src/app/call.tsx that creates a call, publishes the back camera via LiveKit, tells the user (by voice) when the volunteer joins, and ends with one huge button.</task>
<inputs>
- `npm i @livekit/react-native @livekit/react-native-webrtc @livekit/react-native-expo-plugin @config-plugins/react-native-webrtc livekit-client` (add `react-dom@<same as react>` if npm reports ERESOLVE). Add both plugins to app.json. Call `registerGlobals()` at the top of src/app/_layout.tsx.
- Index screen must unmount CameraView when not focused (useFocusEffect) so LiveKit can take the camera.
- call.tsx: createCall(soru, sonYanit) → if mock, speak "servis henüz hazır değil" and show "Geri dön"; else AudioSession.startAudioSession(), `<LiveKitRoom connect audio video={{ facingMode: 'environment' }}>` with a local preview, poll GET /calls/{id} every 2 s (baglandi → say "Gönüllü bağlandı", bitti → say no volunteer and go back), remote participant leaving ends the call, every exit calls POST /calls/{id}/end once.
</inputs>
<limits>Out of scope: CallKit, background mode, push notifications.</limits>
<output>app/src/app/call.tsx, updated _layout.tsx, index.tsx, app.json, package.json.</output>
<check>`scripts/check.sh app` passes. Prebuild check: Podfile contains the livekit podspecs source and cdn.cocoapods.org.</check>
