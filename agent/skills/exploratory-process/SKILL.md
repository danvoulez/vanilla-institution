---
description: Run an exploratory process when no adequate published Skill exists, delegating work and recording acts.
---

Use when a process is exploratory (no adequate published Skill exists) and work needs to be done.

Steps:
1. Query the process with `query_process` to understand current state, acts, and cards.
2. Determine what work is needed to make progress on the problem.
3. Delegate bounded work to the **operator** subagent with a clear task description.
4. When the operator returns, review the output.
5. Admit findings or evidence as institutional acts with `admit_process_act`.
6. Create or update cards to reflect current state and next action.
7. When the work reaches a judgment point, delegate to the **reviewer** subagent for a checkpoint.
8. If the reviewer accepts, the process may close or continue to the next phase.
9. If the process is complete and the path was successful, consider proposing a Skill candidate (see `skill-promotion`).

Rules:
- Exploratory means the path is not known. Iterate. Backtrack if needed.
- Every consequential handoff creates a checkpoint via `record_checkpoint`.
- Do not treat chat text or model output as admitted truth. Use `admit_process_act` to make acts canonical.
- A card is a projection. Update it as understanding evolves.
