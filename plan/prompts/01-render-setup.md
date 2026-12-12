# 01 · Render: create the new services (browser) and enter keys
Model: — · Effort: — · After: 00 · Executor: Claude in the project thread (browser) + Ezgi (keys)

<context>Ezgi wants fresh Render services for this repo (K13), created by Claude through the browser; she types the secrets herself. Read: plan/PROJECT.md G14, K13; handoff of 00. render.yaml must already be on `main`.</context>
<task>Create the Blueprint from render.yaml on Render so `gozol-api` and `gozol-masa` deploy from `main`, then have Ezgi fill the secret env vars.</task>
<inputs>
- Render dashboard → New → Blueprint → connect GitHub repo ezgivo/ibb-gozol (Ezgi may need to grant Render access to the repo; she clicks the GitHub prompt) → branch main → Apply.
- Secrets Ezgi enters (Claude never types keys): ANTHROPIC_API_KEY, LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET (same values as the rehearsal services), DESK_PIN (she picks). Claude may fill non-secret values: CORS_ORIGINS = the gozol-masa URL, VITE_API_URL = the gozol-api URL (then redeploy the static site).
- Free plan only. Anything that asks for payment: stop and ask Ezgi.
</inputs>
<limits>Do not delete or change the rehearsal services (gozol-gonullu etc.). No paid plans.</limits>
<output>Two live Render services; their URLs written into plan/status.js handoff, app/.env.example (EXPO_PUBLIC_API_URL) and docs/SETUP-EZGI.md.</output>
<check>`curl -s https://<gozol-api>/health` → ok:true (ai_mock may still be true until keys are saved); the masa URL loads (HTTP 200).</check>
