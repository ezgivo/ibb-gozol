# 09 · App: İBB video call screen with end-call confirmation
Model: sonnet · Effort: medium · After: 04, 06 · Executor: Claude Code

<context>The user side of "İBB ARA". Follow the mockup artboard "4 · İBB görüntülü arama". Read: plan/PROJECT.md G2, G3, G9, K9, K11; handoffs of 04 and 06.</context>
<task>Build app/src/app/call.tsx: create the call with location, publish the back camera via LiveKit, announce when staff join, and end only after confirmation.</task>
<inputs>
- `npm i @livekit/react-native @livekit/react-native-webrtc @livekit/react-native-expo-plugin @config-plugins/react-native-webrtc livekit-client` (add `react-dom@<same as react>` if npm reports ERESOLVE). Add both plugins to app.json; `registerGlobals()` at the top of src/app/_layout.tsx.
- call.tsx: get location (5 s timeout) → `POST /calls` (konum, the `session_id` route param if present) → if mock: say "Görüntülü arama servisi henüz hazır değil." and show "Geri dön"; else AudioSession.startAudioSession(), `<LiveKitRoom connect audio video={{ facingMode: 'environment' }}>`, local preview full screen; send location every 15 s while waiting/connected; poll GET /calls/{id} every 2 s: baglandi → say "İBB destek masasına bağlandın." + haptic; waiting > 10 min or bitti → say and go back.
- End: big red ARAMAYI BİTİR (label "Aramayı bitir", hint "Onay sorulur.") → `Alert.alert("Aramayı bitirmek istiyor musunuz?", undefined, [{text:"Devam et", style:"cancel"}, {text:"Bitir", style:"destructive", onPress: end}])`. Magic Tap (`onMagicTap` on the root view) opens the same alert. Remote staff leaving ends the call with a spoken message. Every exit calls POST /calls/{id}/end once and stops the audio session.
</inputs>
<limits>Out of scope: CallKit, background mode, push.</limits>
<output>app/src/app/call.tsx, _layout.tsx, app.json, package.json.</output>
<check>`scripts/check.sh app` passes. `EXPO_OFFLINE=1 npx expo prebuild --platform ios --no-install`: Podfile contains the LiveKit podspec source; delete app/ios afterwards.</check>
