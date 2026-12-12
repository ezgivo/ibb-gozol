# 03 · Backend: complaints, desk API and demo seed data
Model: sonnet · Effort: medium · After: 02 · Executor: Claude Code

<context>Turns an AI session into a complaint the İBB desk can edit, approve (mock hand-off to a team) or reject. Read: plan/PROJECT.md G7, G8, G10, G13, K5, K6, V3, V4; handoff of 02.</context>
<task>Add complaint creation from a session (Sonnet summary + chosen frames + location), the PIN-protected desk endpoints and seeded demo complaints.</task>
<inputs>
- schemas: `ComplaintDraft(baslik, kategori, ozet, aciklama, onerilen_ekip, kare_idleri: list[int])` (Sonnet structured output; `ozet` ≤ 2 short sentences for reading aloud; teams list from G10; categories: Yol ve kaldırım, Aydınlatma, Engelli erişimi, Temizlik, Park ve yeşil alan, Toplu taşıma, Diğer).
- backend/complaints.py: thread-safe ComplaintStore with incremental ids starting at 1040; fields id, created_at, durum (bekliyor|onaylandi|reddedildi), baslik, kategori, ozet, aciklama, ekip, konum {lat, lng, dogruluk_m, adres?} | null, photos (bytes in RAM, max 3), ornek: bool, history of status changes. `seed_demo()` adds 6 Turkish sample complaints across İstanbul districts (with lat/lng, no photos, `ornek=True`, 1 already approved, 1 rejected) when SEED_DEMO_DATA=1.
- Endpoints: `POST /complaints/draft` (session_id) → draft for the app to read aloud (no store yet); `POST /complaints` (session_id, draft fields, konum optional) → stored, returns `{id, mesaj: "Şikayetiniz alındı, numarası 1046."}`; desk: `GET /desk/complaints?durum=` (newest first, no photo bytes, `foto_sayisi`), `GET /desk/complaints/{id}`, `PATCH /desk/complaints/{id}` (baslik/aciklama/kategori/ekip), `POST /desk/complaints/{id}/approve` ({ekip}), `POST /desk/complaints/{id}/reject` ({neden?}), `GET /desk/complaints/{id}/photos/{n}` (image/jpeg from RAM). All `/desk/*` need `X-Desk-Pin` via a reusable dependency in backend/auth.py (secrets.compare_digest; 503 Turkish message if DESK_PIN empty; 401 wrong). Approving/rejecting a non-pending complaint → 409.
- Mock mode draft: deterministic draft from the session's last turns.
</inputs>
<limits>Out of scope: persistence, real İBB integration, calls.</limits>
<output>backend/auth.py, backend/complaints.py, schemas.py, main.py updates, tests/test_complaints.py.</output>
<check>`scripts/check.sh backend` passes. Tests: draft → create → list shows it first; photo endpoint returns the selected frame bytes; PATCH edits; approve sets ekip + onaylandi; second approve 409; reject; wrong/missing PIN 401; empty DESK_PIN 503; seed has 6 items with `ornek`.</check>
