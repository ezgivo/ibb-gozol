# 41 · Branding: İBB GözOl name, icon, splash, desk header
Model: sonnet · Effort: low · After: 99 · Executor: Claude Code

<context>This is İBB's own app ("İBB GözOl"). Assets and colours are in design/brand/ (README there). Mockup artboards "F2 · Açılış (splash)" and "F2 · Uygulama ikonu taslakları" (concept A). Read: plan/PROJECT.md G26.</context>
<task>Apply the name, app icon, splash and desk header branding.</task>
<inputs>
- app.json: name "İBB GözOl" (display name); icon = PNG 1024×1024 rendered from design/brand/icon-a.svg (use `npx @resvg/resvg-js-cli` or sharp in a one-off script; commit the PNG to app/assets/icon.png); splash: background #1F4489, image = design/brand/amblem-white.png copied to app/assets/splash-amblem.png, contain, ~40 % width.
- In-app: after the native splash, a 1.2 s accessible intro (amblem + "İBB GözOl", announced once by VoiceOver as "İBB GözOl açılıyor") — skip it when Reduce Motion is on.
- desk-web: header shows amblem-navy.png (32 px high, alt "İBB") + "İBB Destek Masası · GözOl"; favicon from icon-a.svg; page title "İBB GözOl · Destek Masası".
</inputs>
<limits>No other visual changes; the home screen layout is step 44.</limits>
<output>app/app.json, app/assets/{icon.png,splash-amblem.png}, app/src/app/_layout.tsx (intro), desk-web header/favicon.</output>
<check>`scripts/check.sh all` passes; `EXPO_OFFLINE=1 npx expo config --type public` shows name "İBB GözOl" and the icon path; icon.png is 1024×1024 with no alpha channel (App Store rule).</check>
