# 21 · Faz 4: offline fallback (on-device OCR)
> Faz 4 is ON HOLD: /next does not start it until Faz 3 (steps 50–57, 22, M30, M31, M3) is done.
Model: sonnet · Effort: medium · After: M2, M3 · Executor: Claude Code

<context>Keeps text reading working without internet. Read: plan/PROJECT.md G16; handoffs of 06 and 07.</context>
<task>When offline or when /assist fails with a network error, say "İnternet yok, sadece yazıları okuyabilirim." and read the photo's text on-device.</task>
<inputs>
- `npm i expo-text-extractor` (Apple Vision; `isSupported`, `extractTextFromImage(uri)`), `EXPO_OFFLINE=1 npx expo install @react-native-community/netinfo`.
- src/lib/offline.ts: isOnline() (isInternetReachable null = online, rely on timeout), readTextOffline(uri) via intent.ocrToSpeech (join lines, max 600 chars, "Metnin devamı var"). Hide ŞİKAYET and İBB ARA while offline and say why.
</inputs>
<limits>Out of scope: offline speech recognition or scene description.</limits>
<output>app/src/lib/offline.ts, intent.ts (+ocrToSpeech tests), assist.tsx updates.</output>
<check>`scripts/check.sh app` passes; ocrToSpeech tests cover empty, short and long input.</check>
