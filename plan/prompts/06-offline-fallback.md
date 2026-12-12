# 06 · Offline fallback (on-device OCR)
Model: sonnet · Effort: medium · After: 03 · Mode: direct

<context>Keeps text reading working in airplane mode. Read: plan/PROJECT.md G7, K1; handoff of 03.</context>
<task>When offline or when /describe fails with a network error/timeout, say "Çevrim dışı moddasınız, sadece metin okuyabilirim." and read the photo's text on-device.</task>
<inputs>
- `npm i expo-text-extractor` (Apple Vision on iOS; API: `isSupported`, `extractTextFromImage(uri): Promise<string[]>`).
- src/lib/offline.ts: isOnline() via NetInfo (treat isInternetReachable null as online and rely on the request timeout), readTextOffline(uri) using intent.ocrToSpeech (joins lines, max 600 chars, "Metnin devamı var").
- index.tsx: show a "Çevrim dışı mod" badge; if EXPO_PUBLIC_FALLBACK_PHONE is set, replace "İnsana bağlan" with "Telefonla ara" (tel: link) while offline.
</inputs>
<limits>Out of scope: offline speech recognition, offline scene description.</limits>
<output>app/src/lib/offline.ts, intent.ts (+ocrToSpeech tests), updated index.tsx.</output>
<check>`scripts/check.sh app` passes; ocrToSpeech tests cover empty, short and long input.</check>
