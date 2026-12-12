# 08 · App: complaint flow (short spoken summary + confirm)
Model: sonnet · Effort: medium · After: 03, 07 · Executor: Claude Code

<context>Lets the user file an İBB complaint from the conversation with one confirmation. Follow the mockup artboard "3 · Şikayet oluştur". Read: plan/PROJECT.md G3, G7, G13, K11; handoffs of 03 and 07.</context>
<task>Build app/src/app/complaint.tsx: get location (when-in-use, 5 s timeout, continue without it), read the `session_id` route param, call `/complaints/draft`, read a short summary aloud, ask for confirmation, then `POST /complaints` and read the complaint number.</task>
<inputs>
- Spoken text: "<ozet> Fotoğraf ve konumunu da ekleyeceğim. Onaylıyor musun?" (drop "ve konumunu" when no location). Then auto-listen for yes/no (intent.yesNo); GÖNDER (yellow, big) and Vazgeç buttons always available.
- Screen shows category chip, summary text, photo count, and location line (reverse-geocode with expo-location `reverseGeocodeAsync`, fallback "Konum eklendi").
- After success: say the server `mesaj`, haptic success, "Ana ekrana dön" button + auto return after speech. On error: Turkish message, retry button.
- Location denied → say "Konum izni kapalı, şikayet konumsuz gönderilecek." and show "Ayarları aç".
</inputs>
<limits>Out of scope: editing the complaint in the app (the desk edits it).</limits>
<output>app/src/app/complaint.tsx, app/src/lib/location.ts, api additions, tests for the summary sentence builder.</output>
<check>`scripts/check.sh app` passes; tests cover the sentence with and without location.</check>
