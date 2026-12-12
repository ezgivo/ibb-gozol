# GözOl
Voice-first iOS app (Expo) for blind users: "YARDIM İSTE" describes the camera view in Turkish via Claude and keeps a conversation, files complaints to an İBB support desk, and "İBB ARA" opens a LiveKit video call to desk staff who see the caller on a map. desk-web/ is the İBB staff screen. Spec: plan/PROJECT.md. Read only the items a step names (G3, K2…). Approved screen mockup: link in plan/status.js `mockup`. Original plan: docs/GozOl-Proje-Plani.md (read only if a step says so).

## How we work
- Hackathon rule: all application code is written during the event from plan/prompts/. Never copy code from the rehearsal repo (ezgivo/test-project-ezgi).
- Until step 00 is done, app/, backend/, desk-web/ hold only a README and .env.example; scripts/check.sh and app/AGENTS.md are created by step 00.
- Steps: plan/prompts/. State: plan/status.js; view: plan/plan.html. `/next` runs the plan automatically: each step in a fresh subagent on the step's model, verified by step-checker; it stops only for steps marked `human: true` or when a step needs Ezgi's input. `/next <id>` runs one step.
- Git: Faz 3 work happens on branch `faz3` (create it from main if missing); open one PR faz3 → main and keep it updated. Faz 4 is on hold until Faz 3 (M3) is done. Merge to main only when Ezgi says so (main deploys to Render).
- Build on the handoff notes in plan/status.js; don't re-explore finished work.
- Never ship or deploy anything under plan/.
- Checks: `scripts/check.sh [all|backend|web|app]` (must print ALL CHECKS PASSED).
- backend/: Python 3.12+, FastAPI. `cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.txt`; run `.venv/bin/uvicorn main:app --reload`.
- desk-web/: React + Vite + TS (İBB desk staff screen). `npm ci && npm run dev`.
- app/: Expo SDK 58, Expo Router (routes in app/src/app/). Always add deps with `npx expo install` (`EXPO_OFFLINE=1` if api.expo.dev is blocked). Never edit app/ios or app/android by hand; configure in app.json. Read app/AGENTS.md before touching Expo APIs.
- Models: `claude-haiku-5-5` (simple), `claude-sonnet-5-5` (complex). Structured output via `client.messages.parse(output_format=PydanticModel)`.
- Accessibility first (Apple VoiceOver): every control has accessibilityRole + Turkish accessibilityLabel + accessibilityHint, touch targets >= 64 pt, contrast >= 4.5:1, Dynamic Type safe. Double-tap is VoiceOver's own gesture: never implement custom double-tap. Destructive actions (ending a call) ask for confirmation. Font: Atkinson Hyperlegible Next.
- All user-facing text is Turkish. Code, comments in either language; agent files in English.
- API keys only in backend/.env (or the host's env vars). Never in app/, desk-web/ or git. EXPO_PUBLIC_* values are public.
- Never write images to disk on the backend; delete the local photo after use in the app.
- No half features in the demo: hide anything that does not work. Prefer the simplest solution; no new deps without a reason.
- Talk to the user in Turkish and keep replies short.

## Ask first
- Deploying, changing env vars on Render/Railway, spending money (paid plans, API credit), deleting data or the repo, pushing to main when CI is red, sending anything to external people.

## Save tokens
- Search (grep/glob) before reading; open only what the step needs.
- For checks, show the command and a one-line result; show full output only for failures.
- Don't paste file contents into chat; describe changes in a line or two.
- Send verbose work (long logs, big test runs, wide searches) to a subagent and keep only its summary.

## When a step ends
1. In plan/status.js, set status (done or blocked), handoff (at most 3 lines: what changed, where, what the next step needs) and `updated`.
2. Append one line without reading the file: `echo "<date> · <id> · <status> · <one line>" >> plan/LOG.md`
3. Commit with the message "<id>: <title>" and push (`git push`). If CI on main is red after the push, say so and ask before pushing more.
4. Tell the user in Turkish, in at most 2 lines: what was done and the proof. The runner then continues with the next step on its own.

## Compact instructions
Keep the list of changed files, the check commands with their results, and open problems.
