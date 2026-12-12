# 07 · App: "Yardım iste" conversation screen
Model: sonnet · Effort: high · After: 02, 06 · Executor: Claude Code

<context>The AI conversation: speak what the camera sees, ask a context question, listen automatically, keep the session. Follow the mockup artboard "2 · Yardım iste (AI)". Read: plan/PROJECT.md G2, G4, G6, G11, G13, K8, K10; handoffs of 02 and 06; app/AGENTS.md.</context>
<task>Build app/src/app/assist.tsx: on open take a photo → `/assist/start` → say `metin` then `devam_sorusu` → auto-listen (tr-TR) → on speech take a fresh photo → `/assist/{id}/ask` → repeat. Buttons KONUŞ, ŞİKAYET OLUŞTUR, İBB ARA, Kapat.</task>
<inputs>
- First add the shared libs: src/lib/config.ts (EXPO_PUBLIC_API_URL), src/lib/api.ts (fetch with AbortController 25 s, NetworkError vs ApiError with server `mesaj`; all later API calls go here), src/lib/camera.ts (takePicture from a CameraView ref → resize longest side 1280 → JPEG 0.7 → uri; `discard(uri)` deletes the file), src/lib/intent.ts pure helpers with node tests: `yesNo(text)` (evet/tamam/olur/onaylıyorum vs hayır/vazgeç/iptal), `errorMessage(err)`, plus the phase reducer `nextPhase(phase, event)` in src/lib/phase.ts.
- src/lib/listen.ts: wrap expo-speech-recognition (lang tr-TR, interimResults false, iosCategory playAndRecord + defaultToSpeaker, requiresOnDeviceRecognition false, continuous false); stop after 8 s silence; never listen while speaking (wait for `say()` to finish); events via `useSpeechRecognitionEvent`; phase kept in a ref: idle | thinking | speaking | listening.
- Screen: camera stays live behind (hidden from accessibility); transcript list (`accessibilityLiveRegion` not needed on iOS: use announce) showing AI turns and the user's words; status pill (Düşünüyorum… / Konuşuyorum… / Dinliyorum…) announced on change; haptic when listening starts.
- KONUŞ (yellow, big): interrupts speech and starts listening. ŞİKAYET OLUŞTUR (white) → router.push({pathname:'/complaint', params:{session_id}}). İBB ARA (blue) → '/call' with params {session_id}. Kapat (top-left, 64 pt) and accessibilityEscape → back home and end listening.
- Voice intents (intent.ts + tests): if the reply to an offer is yes and `oneri` was "sikayet" → open complaint; "ibb_ara" → open call; phrases "şikayet etmek istiyorum", "İBB'yi ara", "bitti/kapat/teşekkürler" handled locally without an API call.
- Every uploaded photo is deleted right after upload. Network/API errors are spoken in Turkish and the screen stays usable. Mock mode is announced once.
</inputs>
<limits>Out of scope: the complaint screen (08) and call screen (09) internals — routes only. Live bus data is Faz 2.</limits>
<output>app/src/app/assist.tsx, app/src/lib/{config,api,camera,intent,phase,listen}.ts, app/tests/*.test.ts.</output>
<check>`scripts/check.sh app` passes; intent tests cover yes/no, complaint/call/end phrases; a unit test for the phase reducer (no listening while speaking).</check>
