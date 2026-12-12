# 03 · App: main screen (camera, voice question, spoken answer)
Model: sonnet · Effort: high · After: 02 · Mode: plan-first

<context>The user-facing core. Read: plan/PROJECT.md G1, G2, G9, G11, K7, K8; handoffs of 00–02; app/AGENTS.md. Check versioned Expo docs for SDK 58 before using an API.</context>
<task>Build app/src/app/index.tsx: full-screen back camera behind a huge "Sor" button; tap → listen (tr-TR) → photo → POST /describe → speak the answer; offer human help when `insana_oner`. Propose a short plan first and wait for my OK.</task>
<inputs>
- Install: `EXPO_OFFLINE=1 npx expo install expo-camera expo-speech expo-image-manipulator expo-haptics expo-file-system @react-native-community/netinfo` and `npm i expo-speech-recognition`.
- app.json plugins: expo-camera (Turkish cameraPermission, same microphonePermission text — `false` would delete NSMicrophoneUsageDescription), expo-speech-recognition (Turkish microphone + speechRecognition texts).
- src/lib/config.ts (EXPO_PUBLIC_API_URL), api.ts (fetch with AbortController 25 s; NetworkError vs ApiError with server `mesaj`), speech.ts (say(): VoiceOver on → announceForAccessibilityWithOptions, else expo-speech tr-TR; start/stop listening with iosCategory playAndRecord + defaultToSpeaker), camera.ts (takePictureAsync → resize longest side 1280 → JPEG 0.7; discardPhoto deletes the file), intent.ts (pure helpers: wantsHuman, yesNo, errorMessage) with node --test tests.
- Speech events via `useSpeechRecognitionEvent('result'|'end'|'error')`; keep the phase in a ref; max listen 10 s; if recognition is unavailable or denied, describe without a question. If the question asks for a human, go straight to /call.
- components/BigButton.tsx: accessibilityRole button, label + hint, ≥ 64 pt, yellow on black.
- Secondary row: "Tekrar dinle", "İnsana bağlan", "Bilgi ve gizlilik" (about.tsx with AI-can-be-wrong warning and privacy text).
</inputs>
<limits>Out of scope: the call screen (05) and offline OCR (06). Leave an /call route stub.</limits>
<output>app/src/app/{_layout,index,about}.tsx, app/src/lib/*, app/src/components/BigButton.tsx, app/tests/*.test.ts.</output>
<check>`scripts/check.sh app` passes (typecheck, unit tests, expo config, iOS bundle export). `EXPO_OFFLINE=1 npx expo prebuild --platform ios --no-install` then grep Info.plist for the three NS*UsageDescription keys; delete app/ios afterwards.</check>
