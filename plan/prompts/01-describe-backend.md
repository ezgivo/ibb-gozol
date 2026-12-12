# 01 · Backend: /describe with Claude vision
Model: sonnet · Effort: medium · After: 00 · Mode: direct

<context>The core feature: photo + question → short Turkish answer. Read: plan/PROJECT.md G2, G9, G10, G11, K3; handoff of 00 in plan/status.js.</context>
<task>Implement `POST /describe` that sends the image and question to Claude and returns the G2 JSON.</task>
<inputs>
- backend/prompts.py: Turkish system prompt (≤ 3 short sentences, no markdown, clock-face directions, say so when unsure, no identity guessing, critical topics = medicine/money/traffic, never say "you can cross").
- backend/schemas.py: `ModelAnswer(metin: str, guven: Literal["yuksek","dusuk"], kritik_mi: bool)` and `DescribeResponse`.
- backend/describe.py: `client.messages.parse(model=..., max_tokens=2000, system=SYSTEM_PROMPT, output_config={"effort": "low"}, messages=[image base64 block, text block], output_format=ModelAnswer)`. Handle `stop_reason == "refusal"` / `parsed_output is None` as low confidence. Map RateLimitError / APIStatusError / APIConnectionError to a Turkish `DescribeError`. Mock answer when no ANTHROPIC_API_KEY.
- backend/main.py: multipart (`image`, `soru`), accept jpeg/png/webp, ≤ 6 MB, never write to disk, Turkish `{"mesaj": ...}` errors (415/400/413/502), simple per-IP rate limit 30/min, CORS from CORS_ORIGINS.
</inputs>
<limits>Out of scope: routing between models and the critical rule (step 02). Do not call the real API in tests.</limits>
<output>backend/prompts.py, schemas.py, describe.py, main.py, tests/test_describe.py (mocked client via monkeypatch on `get_client`).</output>
<check>`scripts/check.sh backend` passes; tests cover mock mode, bad type, empty file, rate limit, refusal and connection error → 502. Add one wire test that uses the real SDK client against a stubbed HTTP transport (httpx MockTransport) and asserts the request body (model, image block, output format) and that a canned JSON response parses into ModelAnswer.</check>
