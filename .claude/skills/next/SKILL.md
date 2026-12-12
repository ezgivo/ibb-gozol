---
name: next
description: Runs the next step of this project's plan (/next), a named step (/next 03), or keeps going automatically with checks between steps (/next auto).
disable-model-invocation: true
argument-hint: "[step id | auto]"
---
1. Read plan/status.js. If a step id was given ($ARGUMENTS), take that step. Otherwise, if a step is "doing" (an earlier session stopped), resume it; if not, take the first "todo" step without `repeat` or `human: true` whose `after` steps are all "done". If no step can run, say why in one line and stop.
2. If the step's model differs from the model you are running on, say in one line which model and effort it is set for (`/model <name>`, `/effort <level>`). In auto mode, continue anyway; otherwise wait for the user to switch or reply "continue".
3. Set the step to "doing", read plan/prompts/<id>-*.md and carry it out exactly. Use earlier steps' handoff notes instead of re-exploring. A `plan-first` step stops for the user's OK, even in auto mode.
4. Verify: launch the `step-checker` agent with the step id. It runs the step's <check> and `scripts/check.sh`, and returns PASS or FAIL with one line per check. If FAIL, fix and re-run the checker at most twice. If it still fails, set the step to "blocked" with the reason as its handoff, and stop (auto mode stops too).
5. Finish with "When a step ends" in CLAUDE.md.
6. Auto mode ("auto" in $ARGUMENTS): if the checker said PASS, go back to step 1 for the next runnable step, in this same session, until no step can run, a step is blocked, or a plan-first step needs the user.
