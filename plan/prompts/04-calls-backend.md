# 04 · Backend: video calls with LiveKit and caller location
Model: sonnet · Effort: medium · After: 03 · Executor: Claude Code

<context>"İBB ARA" connects the user to desk staff by video; staff see the caller's location. Read: plan/PROJECT.md G8, G9, G13, K5, K6; handoff of 00. Reuses the PIN dependency (backend/auth.py) and the session store from 02–03.</context>
<task>Add an in-memory call queue, LiveKit tokens and location updates, plus the desk call endpoints.</task>
<inputs>
- backend/calls.py: thread-safe CallStore (create/get/waiting/accept/end/expire after 600 s waiting), room `gozol-<id>`, fields durum (bekliyor|baglandi|bitti), created_at, konum {lat,lng,dogruluk_m,zaman} | null, session_id optional (link to an AI session so the desk sees the last AI answer), gorevli. `make_token(identity, name, room)` with `livekit.api.AccessToken(key, secret).with_identity(...).with_name(...).with_grants(VideoGrants(room_join=True, room=room)).to_jwt()`; "mock-token" and `mock: true` when LiveKit env is missing.
- Endpoints: `POST /calls` ({konum?, session_id?}) → {id, room, token, livekit_url, mock}; `GET /calls/{id}` → durum; `POST /calls/{id}/location`; `POST /calls/{id}/end`; desk (X-Desk-Pin): `GET /desk/calls` (waiting + active, with konum and last AI text), `POST /desk/calls/{id}/accept` → {room, token, livekit_url, mock} (409 if not waiting), `POST /desk/calls/{id}/end`.
</inputs>
<limits>Out of scope: recordings, CallKit, push.</limits>
<output>backend/calls.py, (auth.py), main.py updates, tests/test_calls.py.</output>
<check>`scripts/check.sh backend` passes. Tests decode the JWT and assert room + roomJoin; accept twice → 409; location update shows in /desk/calls; expiry after 600 s (monkeypatched clock); mock mode returns mock-token.</check>
