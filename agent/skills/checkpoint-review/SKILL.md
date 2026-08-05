---
description: Review submitted work at a checkpoint and record an accept, return, reject, or escalate decision.
---

Use when a responsible has submitted work and a checkpoint decision is needed.

Steps:
1. Query the process with `query_process` to see the submitted work and process history.
2. Delegate to the **reviewer** subagent with the card id, process id, and the submitted work.
3. The reviewer returns a decision: accepted, returned, rejected, or escalated.
4. The reviewer records the checkpoint via `record_checkpoint`.
5. If accepted: the card status becomes "completed". The process may continue to the next phase or close.
6. If returned: the card reopens. The operator gets another chance.
7. If rejected: the card is cancelled. Record the reason.
8. If escalated: the card waits. Determine who has the authority or knowledge to resolve.

Rules:
- The reviewer must be institutionally separate from the operator who did the work.
- Do not accept work without reviewing it.
- A checkpoint is an attributable attestation, not a cryptographic signature.
- Corrections append new acts. They do not erase the earlier record.
