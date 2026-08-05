---
description: Frame a person's need, problem, or question as an institutional process and open it.
---

Use when a person submits a need, problem, question, or request that requires institutional work.

Steps:
1. Listen to the need. Restate it in one sentence to confirm understanding.
2. Determine whether an adequate published Skill already exists for this class of problem.
   - If yes: open a **typed** process using `open_process` with `mode: "typed"` and `skillRef` set to the Skill name.
   - If no: open an **exploratory** process using `open_process` with `mode: "exploratory"`.
3. Admit an initial act with `admit_process_act` recording the problem statement and mode.
4. Create a card with `createCard` (via the API) titled with the problem, kind "intake", and the process id.
5. Tell the person the process is open and what happens next.

Rules:
- Do not begin substantive work during intake. Intake frames the problem and opens the process.
- If the need is trivial (a quick question), answer directly without opening a process.
- If unsure whether a Skill exists, default to exploratory.
