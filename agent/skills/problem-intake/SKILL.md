---
description: Frame a person's need, problem, or question as an institutional process and open it.
---

Use when a person submits a need, problem, question, or request that requires institutional work.

Steps:
1. Listen to the need. Restate it in one sentence to confirm understanding.
2. Determine whether an adequate published Skill already exists for this class of problem.
   - If yes: open a **typed** process using `open_process` with `mode: "typed"` and `skillRef` set to the Skill name.
   - If no: open an **exploratory** process using `open_process` with `mode: "exploratory"`.
3. Pass the `sessionId` from your session context to `open_process`. Without it the process
   driver cannot attribute this conversation's events to the process.
4. Admit an initial act with `admit_process_act` recording the problem statement and mode.
5. Tell the person the process is open and what happens next.

Cards are projections, not something you author. The process driver creates them
when work is delegated and when a typed process enters a state that declares a
`card:` block. Read them with `query_process` — that is also where you get the
`cardId` a checkpoint needs.

Rules:
- Do not begin substantive work during intake. Intake frames the problem and opens the process.
- If the need is trivial (a quick question), answer directly without opening a process.
- If unsure whether a Skill exists, default to exploratory.
