# 40 · Onboarding: vision profile + AI context
Model: sonnet · Effort: medium · After: 99 · Executor: Claude Code

<context>The AI helps better when it knows how the user sees (a colour-blind user does not need "I see a notebook"). Mockup artboard "F2 · Onboarding: görme durumu". Read: plan/PROJECT.md G25; handoffs of 02, 06, 07.</context>
<task>Ask the vision profile once in onboarding (editable later), store it on the device, send it with every /assist call, and make the system prompt adapt to it.</task>
<inputs>
- Options (multi-select, Turkish labels, ids in English): total (Tam görme kaybı, %100), severe (Ağır az görme, %80 ve üzeri), moderate (Orta az görme, %50–79), mild (Hafif az görme, %50 altı), central (Merkezi görme kaybı, makula / yaşa bağlı), tunnel (Dar görme alanı / tünel görme, glokom), blurry (Bulanık görme, katarakt), colour (Renk körlüğü), light (Işığa hassasiyet / gece körlüğü), age (Yaşa bağlı görme azalması), skip (Söylemek istemiyorum; clears the others).
- app: new onboarding page after permissions; each option a `checkbox` role with `accessibilityState.checked`; ≥ 64 pt rows (46 pt visual + hitSlop is NOT enough: make rows 64 pt); stored in lib/storage.ts; a "Görme durumum" entry on the /assist settings button to change it.
- backend: `/assist/start` and `/ask` accept optional form field `profil` (comma-separated ids, validated against the list). prompts.py adds one Turkish paragraph per selected id, e.g. colour → "Sahneyi uzun anlatma; renk sorularına odaklan, ilk cümlede 'Hangi rengi öğrenmek istersin?' diye sorabilirsin."; central → "Yüzleri ve küçük yazıyı oku, kenardaki genel sahneyi kısa geç."; total → current behaviour; skip/none → ask "Ne konuda yardım lazım? Kamerayı görmemi istediğin şeye çevir." when the scene is unclear.
</inputs>
<limits>Never send the profile anywhere except /assist; never log it.</limits>
<output>app/src/app/onboarding.tsx (+ profile page), lib/storage.ts, lib/api.ts, assist.tsx; backend/prompts.py, main.py, schemas.py; tests.</output>
<check>`scripts/check.sh all` passes; backend test: profil=colour adds the colour paragraph to the system prompt and an unknown id is ignored; app test: "skip" clears other selections.</check>
