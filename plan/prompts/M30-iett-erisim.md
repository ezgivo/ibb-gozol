# M30 · İETT reachable from the iPhone's networks (Ezgi)
Model: — · Effort: — · After: 48 · Executor: Ezgi with iPhone + Mac (Claude Code runs the commands)

<context>Faz 3 item 1, first check. Render (Frankfurt) could not reach İETT, so the app will call İETT directly from the phone (steps 50–51). Before trusting that, check the networks the phone really uses: Wi-Fi and mobile data. This step does not block development: /next keeps going with step 50 while this waits. Read: plan/PROJECT.md K18, G37.</context>
<task>Prove that api.ibb.gov.tr answers on the iPhone's Wi-Fi and on its mobile data, and that İETT's own "Otobüsüm Nerede?" page loads on the phone.</task>
<inputs>
1. iPhone Safari, Wi-Fi on: open https://iett.istanbul/WMyBus, pick a nearby stop, note whether arrival times appear. Then Wi-Fi off (mobile data): same.
2. Mac on the same Wi-Fi as the phone, Claude Code runs one SOAP call (GetDurak_json for a real stop, e.g. the one nearest Tech İstanbul Kayışdağı) with curl, `-m 10`, and prints HTTP code + time:
   `curl -s -m 10 -o /dev/null -w "%{http_code} %{time_total}s\n" -H 'Content-Type: text/xml; charset=utf-8' -H 'SOAPAction: "http://tempuri.org/GetDurak_json"' --data '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><GetDurak_json xmlns="http://tempuri.org/"><DurakKodu>DURAK_KODU</DurakKodu></GetDurak_json></soap:Body></soap:Envelope>' https://api.ibb.gov.tr/iett/UlasimAnaVeri/HatDurakGuzergah.asmx`
3. Mac joined to the iPhone's Personal Hotspot (= the phone's mobile data path): run the same curl.
4. The in-app check (the app itself calling İETT on Wi-Fi and mobile data) happens in M31, once step 51 is built.
</inputs>
<limits>No code changes. Do not change Render settings.</limits>
<output>Results in plan/status.js: M30 handoff + `metrics` rows "İETT erişimi: iPhone Wi-Fi" and "İETT erişimi: mobil veri" (value = "erişiliyor (… ms)" / "erişilemiyor: <hata>"). Anything not tried stays "doğrulanmadı". One line in plan/LOG.md.</output>
<check>Both networks have a recorded result, or "doğrulanmadı" with the reason.</check>
