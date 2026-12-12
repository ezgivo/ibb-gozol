# 00 · Scaffold the monorepo
Model: haiku · Effort: low · After: — · Mode: direct

<context>Creates the empty, buildable skeleton every later step builds on. Read: plan/PROJECT.md items K2, K10, G10. If CLAUDE.md is not already loaded, read it first.</context>
<task>The repo already has empty app/, backend/, volunteer-web/ folders with a README each (replace them). Create the three projects (app/, volunteer-web/, backend/) and the shared tooling so `scripts/check.sh all` passes on an empty app.</task>
<inputs>
- app/: `npx create-expo-app@latest app --template blank-typescript` (move the placeholder app/README.md aside first), then `EXPO_OFFLINE=1 npx expo install` (api.expo.dev may be blocked in the cloud env) expo-router react-native-safe-area-context react-native-screens expo-linking expo-constants expo-status-bar expo-dev-client expo-build-properties expo-splash-screen expo-system-ui`. Set package.json `main` to `expo-router/entry`; routes live in app/src/app/. app.json: name "GözOl", bundleIdentifier `com.ezgialcicek.gozol`, dark UI, black background, ios.infoPlist CFBundleDevelopmentRegion "tr", expo-build-properties ios.deploymentTarget "16.4". Add /ios and /android to app/.gitignore. Keep app/AGENTS.md from the template. Phone testing uses a development build (expo-dev-client), never Expo Go.
- volunteer-web/: `npm create vite@latest volunteer-web -- --template react-ts`, html lang="tr".
- backend/: requirements.txt (fastapi, uvicorn[standard], anthropic, livekit-api, python-multipart, pydantic-settings), requirements-dev.txt (+pytest, httpx, ruff), pyproject.toml (pytest pythonpath ".", ruff line-length 125, ignore B008), config.py (pydantic-settings, all keys default "" → mock mode), main.py with `GET /health` returning `{ok, ai_mock, livekit_mock}`, .env.example with every key and a Turkish comment.
- Root: .gitignore (.env, .venv, node_modules, dist), scripts/check.sh (sections backend/web/app/all, one PASS/FAIL line each), .github/workflows/ci.yml (3 jobs mirroring check.sh), render.yaml (backend web service rootDir backend + static site rootDir volunteer-web, secrets `sync: false`).
</inputs>
<limits>Out of scope: any feature code. The GitHub repo exists (ezgivo/ibb-gozol). Keep the existing root .gitignore and .env.example files; extend them if needed.</limits>
<output>The folders and files above, committed.</output>
<check>`scripts/check.sh all` prints ALL CHECKS PASSED. `curl localhost:8000/health` returns ok:true with uvicorn running.</check>
