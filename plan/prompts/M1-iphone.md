# M1 · Open the prototype on Ezgi's iPhone (development build)
Model: — · Effort: — · After: 99, 01 · Executor: Ezgi on the Mac (Claude Code on the Mac can run the commands)

<context>End of Faz 1: the app runs on a real iPhone against the Render backend. Read: docs/MAC-IOS.md, docs/SETUP-EZGI.md, docs/A11Y-TESTS.md; handoffs of 01 and 99.</context>
<task>Build and install the development build on the iPhone and walk the end-to-end check in PROJECT.md "Bitti tanımı" with VoiceOver on, then every device scenario in docs/A11Y-TESTS.md (B1–B19, C1–C2), filling the Sonuç column.</task>
<inputs>
- Mac with macOS Tahoe 26.2+ and Xcode 26.4+ (if not: Batuhan's Mac). iPhone in Developer Mode, signed into Xcode with a free Apple ID (Personal Team).
- `cd app && cp .env.example .env` (EXPO_PUBLIC_API_URL = gozol-api URL), `npm ci`, `npx expo run:ios --device` (first build on an Intel Mac 20–40 min). Trust the developer certificate on the phone.
- Desk: open the gozol-masa URL on a laptop, log in with DESK_PIN.
</inputs>
<limits>No paid Apple account or EAS without asking.</limits>
<output>Notes in plan/status.js handoff: what worked, what failed (each failure becomes a fix step before Faz 2).</output>
<check>All items of "Bitti tanımı" (iPhone part) pass on the device; docs/A11Y-TESTS.md has a result in every row, and each ✗ is listed in plan/status.js `open`.</check>
