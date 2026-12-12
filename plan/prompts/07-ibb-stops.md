# 07 · İBB stop data enrichment (real İETT + sample fallback)
Model: sonnet · Effort: medium · After: 02 · Mode: direct

<context>Adds city data to stop-sign answers. Read: plan/PROJECT.md G8, V3, S1; handoff of 02.</context>
<task>Load a stops CSV and append the serving lines when the answer names a known stop in a stop/sign context. Add a stdlib-only script that builds the CSV from the real İETT SOAP web service.</task>
<inputs>
- backend/data/duraklar_ornek.csv (columns `durak_kodu,durak_adi,hatlar`, lines separated by `;`; mark clearly as SAMPLE data in backend/data/README.md). Setting IBB_STOPS_CSV (default data/duraklar_iett.csv); if that file is missing, fall back to the sample and log it.
- backend/ibb_data.py: cached loader keyed by fold(name), whole-word match on the folded answer, only when the question or answer has stop context (durak, tabela, otobüs, hat…), skip if all lines are already in the answer, append "<Durak> durağından X ve Y hatları geçiyor." Call it from describe.py before the suffixes.
- backend/iett_fetch.py (urllib + xml.etree, no new deps): source "İETT Web Servis Kullanım Dokümanı v1.5". Line list: `https://api.ibb.gov.tr/iett/UlasimAnaVeri/HatDurakGuzergah.asmx` GetHat_json (empty HatKodu = all lines) → SHATKODU. Stops per line: `https://api.ibb.gov.tr/iett/ibb/ibb.asmx` DurakDetay_GYY(hat_kodu) → HATKODU, DURAKKODU, DURAKADI. SOAP 1.1, namespace `http://tempuri.org/` (override with --ns). Flags: --limit N for a trial, --out. Polite delay between calls, retries, progress output. Writes data/duraklar_iett.csv.
</inputs>
<limits>The cloud env cannot reach api.ibb.gov.tr (blocked/reset): do not call it in tests; parse saved sample XML/JSON fixtures instead. Ezgi runs the script on her Mac (on 11 Dec it timed out from there too; try again on the event network).</limits>
<output>backend/ibb_data.py, backend/iett_fetch.py, data files, tests (enrichment + fetch parsing with fixtures).</output>
<check>`scripts/check.sh backend` passes; a mock answer about a stop sign mentioning Kadıköy gets "14M" and "15F" appended from the sample; a non-stop answer mentioning Kadıköy gets nothing appended.</check>
