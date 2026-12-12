---
name: next
description: Runs this project's plan automatically (/next), step after step, each step in a fresh subagent on its own model, verified by step-checker; stops only when Ezgi is needed. /next <id> runs one named step.
disable-model-invocation: true
argument-hint: "[step id]"
---
You are the runner. Keep your own context small: you never do a step's work yourself; a subagent does.

1. Read plan/status.js. If a step id was given ($ARGUMENTS), take that step and stop after it. Otherwise: a step that is "doing" (an earlier run stopped) first; else the first "todo" step without `repeat` whose `after` steps are all "done". If none can run, say why in one Turkish line and stop.
2. If the step has `human: true`: tell Ezgi in Turkish (max 4 lines) what the step needs from her and who does it (`executor`), with the prompt path plan/prompts/<id>-*.md. Then skip it and look for another runnable non-human step (step 1 rules); stop only when nothing else can run. When she says a human step is done, set it "done" with her notes as handoff and continue at 1.
3. Set the step to "doing". Launch ONE Agent (subagent_type general-purpose, `model` = the step's model: haiku | sonnet | opus) with this prompt: "You execute plan step <id> of this repo. Read CLAUDE.md, then plan/prompts/<id>-*.md, and the handoffs it names from plan/status.js. Carry the step out exactly. Run its <check>. Do not edit plan/status.js, plan/LOG.md, and do not commit. If you cannot continue without a decision or a secret only the user can give, stop and reply starting with NEEDS_INPUT: and one Turkish question with 2–3 options. Otherwise reply in at most 8 lines: changed files, check command + one-line result, and a handoff of at most 3 English lines."
4. NEEDS_INPUT → ask Ezgi with AskUserQuestion (recommended option first), then relaunch the subagent with her answer appended. This is the only time a normal step stops.
5. Verify: launch the `step-checker` agent with the step id. FAIL → relaunch the step's subagent with the checker's FIX line, then re-check; at most 2 rounds. Still FAIL → set "blocked" with the reason as handoff, tell Ezgi in 2 Turkish lines, and stop.
6. PASS → finish with "When a step ends" in CLAUDE.md (status, LOG line, commit, push).
7. Without a step id: go back to 1 for the next step, in this same session. Keep a 1-line Turkish progress note per step in chat; nothing more.
