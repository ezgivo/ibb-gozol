# 05 · Desk web: complaints stream, video call and caller map
Model: sonnet · Effort: medium · After: 03, 04 · Executor: Claude Code

<context>The screen İBB desk staff use. Must stay very simple. Layout and wording follow the approved mockup (artboard "5 · İBB destek masası", https://claude.ai/artifact/8Ey8Qab49UDWjgg51eqpqc). Read: plan/PROJECT.md G1, G8, G9, G10, G11, K6, K12; handoffs of 03 and 04.</context>
<task>Build desk-web: PIN login, right-hand complaint stream with a detail panel (edit, team, approve, reject), incoming-call alert, LiveKit video and a Leaflet map of the caller's location.</task>
<inputs>
- `npm i livekit-client @livekit/components-react @livekit/components-styles leaflet react-leaflet @types/leaflet`.
- src/api.ts (VITE_API_URL, X-Desk-Pin from sessionStorage, Turkish errors), src/App.tsx (login → desk), src/ComplaintList.tsx (≤ 340 px right column; status chips Yeni/Onaylandı/Reddedildi; "Örnek" tag for seeded items; poll 3 s), src/ComplaintDetail.tsx (editable textarea + title, category, team select, photos from /photos/n, small map if konum, "Onayla ve aktar" / "Reddet" with a one-line Turkish result "Onaylandı → Yol Bakım"), src/CallPanel.tsx (waiting call banner with beep + tab title count, "Kabul et" → `<LiveKitRoom audio video={false}>` showing the caller's camera large, mic toggle, "Görüşmeyi bitir"; last AI answer shown under the video), src/CallerMap.tsx (react-leaflet, OSM tiles `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png` with attribution, marker + accuracy circle, re-centres on location updates every 5 s, "Konum paylaşılmadı" when null).
- Layout: header; main column = active call (video + map side by side, wraps under 1100 px) then selected complaint detail; right column = stream. Empty state when no call: "Bekleyen arama yok".
- Font Atkinson Hyperlegible Next; colors from G1; real buttons/labels; visible focus; works with keyboard; mock mode banner in Turkish.
</inputs>
<limits>Out of scope: accounts, history pages, real hand-off to teams.</limits>
<output>desk-web/src/* as above, index.css.</output>
<check>`scripts/check.sh web` passes. Headless check (Playwright, chromium preinstalled) against a local backend with SEED_DEMO_DATA=1 and DESK_PIN=1234: wrong PIN → Turkish error; right PIN → 6 complaints listed; open one → edit text → approve → chip "Onaylandı"; create a call via `POST /calls` with konum → banner appears. Save one screenshot to /tmp and look at it.</check>
