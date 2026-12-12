# 02 · Confidence, critical-topic rule and model router
Model: sonnet · Effort: medium · After: 01 · Mode: direct

<context>Makes answers safe and cheap. Read: plan/PROJECT.md G3, G4, K4; handoff of 01.</context>
<task>Add keyword routing (simple → claude-haiku-5-5, else claude-sonnet-5-5), the critical-topic rule and the human-offer logic to describe.py.</task>
<inputs>
- backend/textutil.py: `tr_lower` (İ→i, I→ı) and `fold` (strip Turkish diacritics) for matching.
- backend/router.py: SIMPLE_KEYWORDS (oku, ne yazıyor, renk, para, lira, tabela, etiket, fiyat…), CRITICAL_KEYWORDS for the question, a narrower CRITICAL_ANSWER_KEYWORDS for the answer (ilaç, doz, son kullanma, banknot, lira, fatura, trafik ışığı, yaya geçidi) so ordinary scene words like "araba" don't trigger, TRAFFIC_KEYWORDS.
- describe.py: kritik = model flag OR keyword rule; insana_oner = kritik or guven == "dusuk". Append " Bundan emin değilim." when low confidence, " Trafikte sadece yapay zekâya güvenmeyin." for traffic, " İnsana bağlanmak ister misiniz?" when offering. Log model + duration.
</inputs>
<limits>Out of scope: an LLM-based classifier.</limits>
<output>backend/textutil.py, router.py, updated describe.py, tests/test_router.py.</output>
<check>`scripts/check.sh backend` passes; tests assert routing for 4 simple + 3 complex questions and the critical/traffic cases.</check>
