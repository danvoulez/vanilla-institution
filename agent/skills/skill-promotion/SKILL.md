---
description: Convert a successful exploratory process path into a reusable Skill candidate for future typed processes.
---

Use when an exploratory process has succeeded and the path should be generalized into a reusable Skill.

Steps:
1. Query the completed process with `query_process` to review the full act history.
2. Delegate to the **process-designer** subagent with the process id.
3. The process-designer analyzes what happened and writes a SKILL.md.
4. The process-designer proposes the candidate via `propose_skill_candidate`.
5. The candidate enters "draft" status. It must be reviewed before publication.
6. A human reviews the candidate. If approved, status moves to "approved" then "published".
7. Once published, future processes with similar problems can pin this Skill as a typed process.

Rules:
- Only generalize from successful paths. Failed paths produce learning, not Skills.
- A Skill candidate is a draft, not a published procedure. Do not use it until approved.
- The SKILL.md must be specific, honest, and reusable.
- Skill promotion is an institutional process, not an automatic conversion.
