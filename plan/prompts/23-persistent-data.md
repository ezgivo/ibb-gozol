# 23 · Faz 4: keep complaints and call history across restarts
> Faz 4 is ON HOLD: /next does not start it until Faz 3 (steps 50–57, 22, M30, M31, M3) is done.
Model: sonnet · Effort: medium · After: M2, M3 · Executor: Claude Code

<context>Render free instances restart and RAM data is lost; the desk should keep complaints for the demo day and after. Read: plan/PROJECT.md G7, G8, G13, G19, K5; handoffs of 03 and 04.</context>
<task>Move the complaint store (and a light call log without media) to a database, keeping the same API.</task>
<inputs>
- Render PostgreSQL free instance (ask Ezgi before creating it: it expires after the free period) or SQLite on a Render disk (paid: ask). Default proposal: Render Postgres free + `DATABASE_URL`; fall back to the in-memory store when DATABASE_URL is empty (tests and local).
- Photos: store resized JPEG bytes in the DB (bytea, max 3 per complaint) — still never written to the server's filesystem (G13). Add a 30-day auto-delete for photos.
- Keep `seed_demo()` only when the table is empty.
</inputs>
<limits>Ask first: creating the Render database or any paid plan. No ORM migration framework unless needed; plain SQL with psycopg is enough.</limits>
<output>backend/db.py, complaints.py refactor (store interface + memory/postgres implementations), tests with the memory store and one optional Postgres test skipped without DATABASE_URL.</output>
<check>`scripts/check.sh backend` passes; on Render, a complaint created before a manual restart is still listed after it.</check>
