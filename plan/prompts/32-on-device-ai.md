# 32 · Faz 4: on-device AI when offline (Apple Foundation Models)
> Faz 4 is ON HOLD: /next does not start it until Faz 3 (steps 50–57, 22, M30, M31, M3) is done.
Model: opus · Effort: high · After: 21, M3 · Executor: Claude Code · Mode: plan-first

<context>Offline, the app can only read text (21). Apple's on-device model (Turkish since iOS 26.1, iPhone 15 Pro and later) could answer questions about that text. Read: plan/PROJECT.md G22; handoff of 21.</context>
<task>Check feasibility from Expo (a local Expo module wrapping FoundationModels), propose the smallest useful feature (Q&A over OCR text, e.g. "son kullanma tarihi ne?"), wait for Ezgi's OK, then build.</task>
<inputs>Apple FoundationModels docs, Expo Modules API docs (versioned SDK 58).</inputs>
<limits>Hide the feature on unsupported devices. No image understanding claims if the model is text-only.</limits>
<output>app/modules/gozol-ondevice/ (local Expo module), offline flow update.</output>
<check>`scripts/check.sh app` passes; on a supported iPhone in airplane mode a question about a printed label is answered in Turkish.</check>
