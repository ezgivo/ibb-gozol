# 45 · Neredeyim?, Şikayetlerim and complaint pins on the desk map
Model: sonnet · Effort: medium · After: 44 · Executor: Claude Code

<context>Three small demo wins Ezgi approved: say where I am, tell me what happened to my complaint (closes the demo loop after the desk approves), and show complaints on the desk map. Read: plan/PROJECT.md G30, G31, G32; handoffs of 03, 05, 43, 44.</context>
<task>Build the two app entries and the desk map pins.</task>
<inputs>
- Neredeyim?: reverseGeocodeAsync → short sentence "Moda Caddesi, Caferağa Mahallesi, Kadıköy." + nearest İETT stop within 300 m from /iett/nearby ("En yakın durak Fabrikalar, 80 metre."). Also answer "neredeyim" in /assist locally without an API call.
- Şikayetlerim: the app stores a random device id (lib/storage.ts) and sends it as `cihaz_id` with POST /complaints; backend `GET /complaints/mine?cihaz_id=` returns id, baslik, durum, ekip, updated_at; the screen reads "1046 numaralı şikayetin onaylandı, Yol Bakım ekibine iletildi." Also answer "şikayetim ne oldu" in /assist.
- Desk: the existing map shows every complaint with konum as a pin (colour by durum: bekliyor yellow, onaylandi green, reddedildi grey, each also with a text label — colour is never the only cue); clicking a pin opens the complaint detail; a toggle "Arama / Şikayetler" switches what the map shows when no call is active.
</inputs>
<limits>cihaz_id is not personal data; never combine it with location in logs.</limits>
<output>app/src/app/{nerede,sikayetlerim}.tsx, intent.ts; backend complaints.py, main.py, tests; desk-web CallerMap/ComplaintMap.</output>
<check>`scripts/check.sh all` passes; backend test: /complaints/mine returns only that device's complaints; intent tests for "neredeyim" and "şikayetim ne oldu".</check>
