---
description: Use when a person or system submits a request that needs investigation, execution, and independent review.
---

# Generic Request

## Purpose

Use this process for a bounded request that requires one worker to perform the work and another worker to review it.

The process is successful when the requested outcome is produced, supported by adequate evidence, and accepted by the reviewer.

## Intake guidance

Clarify only information that materially affects execution.

The intake must identify:

- the problem;
- the desired outcome;
- relevant constraints;
- what would count as a successful result.

Do not request information already present in the process record.

## State instructions

### intake

Act as the operator.

Review the original request and produce a bounded work brief. Resolve obvious ambiguity through available evidence before asking the requester.

When the brief is sufficient, submit the structured event `request.clarified`.

### execution

Act as the operator.

Perform the work described by the approved brief. Use only the capabilities available in this state.

Code may be executed in the sandbox when useful, but code execution is not mandatory.

Submit:

- the result;
- evidence supporting it;
- known limitations;
- unresolved risks.

When ready for review, submit `work.submitted`.

When work cannot continue, submit `work.blocked` with the blocker, attempted resolutions, and recommended next action.

### review

Act as an independent reviewer.

Check the result against the intake, evidence, constraints, and output schema.

Submit `review.accepted` only when the result meets the process purpose.

Submit `review.rejected` with concrete corrections when further work is required.

### escalation

Determine whether the blocker can be resolved through new information, changed scope, another capability, or cancellation.

Submit `escalation.resolved` with the updated execution instructions, or `process.cancelled` with the reason.

## Evidence and quality

Evidence must identify its source and relevance.

A conclusion must not be presented as established when the evidence only supports an inference.

Corrections append to the process history. They do not replace earlier submissions.

## Escalation

Escalation must include:

- the blocker;
- what was attempted;
- the exact decision needed;
- the recommended resolution;
- the consequence of delay or error.

## Completion

A worker completing a task does not complete the process.

The process reaches `completed` only after `review.accepted`.

The process reaches `cancelled` only after `process.cancelled`.

## Learning

After completion, compare the actual execution with this Skill.

A patch may be proposed when:

- instructions were repeatedly insufficient;
- a missing capability caused unnecessary escalation;
- a transition was ambiguous;
- the same correction appeared in multiple processes;
- a useful validation could become deterministic.

A proposed patch is not active until a human confirms and publishes a new Skill version.
