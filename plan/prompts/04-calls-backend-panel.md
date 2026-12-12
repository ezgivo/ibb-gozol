# 04 · Human help: call queue, LiveKit tokens and volunteer panel
Model: sonnet · Effort: medium · After: 02 · Mode: direct

<context>Lets a volunteer see through the user's camera. Read: plan/PROJECT.md G5, G6, K5, K6; handoff of 02. Can run in parallel with 03.</context>
<task>Add the call endpoints with an in-memory queue and LiveKit tokens, and build the volunteer web panel.</task>
<inputs>
- backend/calls.py: thread-safe CallStore (create/get/waiting/accept/end/expire after CALL_TIMEOUT 600 s), room `gozol-<id>`; `make_token` with `livekit.api.AccessToken(key, secret).with_identity().with_name().with_grants(VideoGrants(room_join=True, room=...)).to_jwt()`, "mock-token" when LiveKit env is missing.
- backend/main.py: endpoints from G5; volunteer endpoints require `X-Volunteer-Pin` (secrets.compare_digest), 503 if VOLUNTEER_PIN is empty; accepting a non-waiting call → 409.
- volunteer-web: `npm i livekit-client @livekit/components-react @livekit/components-styles`. PIN login (sessionStorage), poll every 3 s, beep + tab title count on new calls, list shows age, question and AI answer, "Kabul et" → `<LiveKitRoom audio video={false}>` showing the user's camera track large, mic/camera toggles, "Görüşmeyi bitir" → POST end. Mock mode shows a clear Turkish notice. VITE_API_URL in .env.example.
</inputs>
<limits>Out of scope: accounts, call history, recordings.</limits>
<output>backend/calls.py, main.py, tests/test_calls.py; volunteer-web/src/{api.ts,App.tsx,CallRoom.tsx,index.css}.</output>
<check>`scripts/check.sh backend web` style: run `scripts/check.sh backend` and `scripts/check.sh web`, both pass. Tests decode the JWT and assert room + roomJoin. Optional: headless browser flow wrong PIN → error, right PIN → call appears → accept → end.</check>
