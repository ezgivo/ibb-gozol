# 33 · Faz 3: real hand-off to İBB systems
Model: opus · Effort: high · After: 23 · Executor: Claude Code · Mode: plan-first

<context>In Faz 1 approval only changes a status (mock). A real pilot needs the complaint to reach İBB's own request system (Beyaz Masa / Çözüm Merkezi) and staff accounts. Read: plan/PROJECT.md G23; handoff of 23.</context>
<task>Once İBB shares an API or export format, propose the integration (and staff login instead of the shared PIN), wait for Ezgi's OK, then build.</task>
<inputs>İBB API documentation (Ezgi provides), KVKK requirements for photos and location.</inputs>
<limits>Ask first: anything that sends data to an İBB system.</limits>
<output>backend/ibb_export.py, desk login, tests with recorded fixtures.</output>
<check>An approved complaint appears in the İBB test system with photos and location; desk staff log in with their own accounts.</check>
