# Current state

An executable photograph of what this repository actually does, taken against
the installed runtime rather than the docs. Everything here was verified by a
command; anything not verified is listed under [Not verified](#not-verified) or
absent entirely.

This document exists because the plan that follows it depends on facts about
eve, and reading those facts from the published documentation of a different
version is how the institution ends up maintaining a second, drifting
description of things the runtime already knows.

**Taken at:** eve `0.20.0`, zod `4.4.3`, node `>=24`, pnpm `9.15.0`.

---

## The runtime surface

`npx eve info --json` and `GET /eve/v1/info` both return an `AgentInfoResponse`
stamped `kind: "eve-agent-info"`, `version: 1`. eve's own eval target rejects
any other discriminant, which makes those two fields the contract pin. Mirrored
in [`shared/schemas/eve-agent-info-v1.ts`](../shared/schemas/eve-agent-info-v1.ts).

| Slot | Count | Notes |
|---|---:|---|
| tools | 11 | `eve info` lists 10 — `github.ts` is a `defineDynamic` resolver and does not appear as a static tool |
| skills | 5 | only `generic-request` carries a `process.yaml` |
| subagents | 3 | `operator`, `reviewer`, `process-designer` |
| channels | 3 | `eve`, `slack`, `sendblue` |
| connections | 1 | `linear` |
| hooks | 1 | `process-driver` |
| schedules | 0 | the slot is empty |
| evals | 0 | `eve eval --list` → `No evals found` |

Routes the runtime publishes:

```
GET   /eve/v1/info
POST  /eve/v1/session
POST  /eve/v1/session/:sessionId
GET   /eve/v1/session/:sessionId/stream
POST  /eve/v1/sendblue/webhook
POST  /eve/v1/slack
```

### Three facts that shape the plan

**`tools.dynamic` describes resolvers, not resolved tools.** Each entry carries
`slug`, `eventNames`, and its source path. The tools a resolver produces depend
on the principal, the tenant, and session data, so the effective capability set
of a given caller is not readable from this endpoint at all. Anything that needs
effective capabilities has to observe the session.

**The endpoint cannot carry the Process Skill contract.** `AgentInfoSkillEntry`
is fixed at `description | license | markdown | metadata | name`, and `metadata`
is `Record<string, string>` — a flat map. A nested institution contract does not
fit, in any authoring form: not as SKILL.md frontmatter, not as a `process.yaml`
sibling (which is legitimate packaging but is not projected), not via
`defineSkill`. The contract needs its own transport.

**The payload is not safe to forward.** `instructions.static.markdown` is the
agent's system prompt and `skills[].markdown` is each procedure in full. Any
projection to a browser has to redact both.

---

## The event vocabulary

The runtime emits **27** durable stream event types. Hooks fire *after* eve has
accepted and durably recorded each event, so the runtime is already the archive:
nothing is lost by the institution choosing not to admit an event.

`agent/hooks/process-driver.ts` subscribes to **9**:

```
action.result  input.requested  message.received  session.completed
session.failed  session.waiting  subagent.called  subagent.completed
turn.failed
```

The **18** unsubscribed include the ones that carry what the institution most
needs:

| Unsubscribed | What it carries |
|---|---|
| `actions.requested` | the request itself — `toolName` / `subagentName` / `input`, correlated to its result by `callId`. The hook currently records the verdict without the case |
| `authorization.required` / `.completed` | authorization decisions, with `outcome` and `reason` |
| `session.started`, `turn.started`, `step.started` | where `defineDynamic` resolves — the only place effective capabilities are observable |
| `step.completed` | `usage.costUsd` and token counts — per-step spend |
| `subagent.event` | the child's entire event stream, nested recursively |

`RuntimeActionRequest` is a discriminated union of four kinds, each with
`callId` and `input`: `tool-call`, `subagent-call`, `remote-agent-call`, and
`load-skill`. Loading a procedure is a first-class runtime action, so a process
being instantiated from a Skill is already an observable durable fact.

`ActionResultStatus` is `completed | failed | rejected` — a denial is a
first-class status, not an error. `AuthorizationOutcome` is
`authorized | declined | failed | timed-out`.

The full table, with per-event admission policy, is in
[`shared/schemas/eve-stream-events.ts`](../shared/schemas/eve-stream-events.ts).
It is keyed on the complete union, so a new event type in a future eve release
fails the build until someone classifies it.

### Act vocabulary divergence

Two act types the reducer writes today do not name the fact correctly. Recorded
rather than renamed, because renaming an act the reducer emits is Marco 3's job:

| Event | Emitted today | Target | Why |
|---|---|---|---|
| `subagent.completed` | `employee_completed` | `work_submitted` | submission is not acceptance — the checkpoint decides that separately |
| `session.waiting` | `session_waiting` | *(reference only)* | a session parking is a runtime fact, not a commitment the institution can be held to |

---

## The application surface

Separate service, separate vocabulary. 13 Drizzle tables, 46 API route files,
Better Auth, the chat UI.

**The one seam that works.** Identity flows in and the session flows back:

1. [`agent/channels/eve.ts`](../agent/channels/eve.ts) maps a Better Auth session
   to an eve principal (`principalId`, `principalType`, `issuer: "app"`).
2. [`thread-state.ts`](../app/composables/chat/providers/eve/thread-state.ts)
   persists `snapshot.session.sessionId` into the thread's `state`.
3. [`process-intake.ts`](../server/utils/process-intake.ts) resolves it back via
   `findProcessBySessionId` against `processes.rootSessionId` and
   `employeeRuns.childSessionId`.

Everything else the app knows about the institution is maintained by hand.

### Known duplication

`server/connectors.ts` re-declares GitHub and Linear. The `ConnectorDef` type
carries the comment *"must match `agent/connections/<id>.ts`"* — institutional
coherence delegated to a human remembering to mirror a directory into a
TypeScript array. Only `agent/connections/linear.ts` exists; GitHub is a
`defineDynamic` in `agent/tools/github.ts` and is not a connection at all.

### Deployment topology

`eve/nuxt` is a Nuxt module (`nuxt.config.ts`), so the runtime is hosted by the
same Nitro server as the app. **One deployment, not two.** `/eve/v1/info` and
`/api/*` are served by the same process.

This matters for reading everything above: the boundary between the two
vocabularies is real and worth respecting, but it is not currently a network
boundary.

### Latent architectural defect

`getSkillsDir()` in
[`server/utils/process-skill-parser.ts`](../server/utils/process-skill-parser.ts)
resolves the Skill snapshot by probing `cwd/agent/skills`, `../agent/skills`,
`../../agent/skills`. Its own comment gives the reason: *"The Nuxt server and
the Eve service can run from different working directories."*

**This is not broken today.** Under the single-deployment topology above, the
first candidate resolves and the fallback never fires. The comment is
anticipatory rather than descriptive, and the defect is latent: it activates the
day the runtime becomes its own deployment, at which point the probe finds
nothing and falls back to a path that does not exist — with live processes
pinned to snapshots the other side can no longer read.

The pinning it serves is correct: processes store `skillRef`, `skillVersion`,
`skillHash`, `skillSnapshot`, and the reducer reads the snapshot rather than the
current file. Only the **origin** of the snapshot is wrong, and only once the
services split. Fixing it before that is cheap; fixing it after is a migration.

### Contract not executed

`shared/schemas/process-skill.ts` declares `approval: none | human | policy` per
capability. Grep across `server/utils/`, `server/api/`, `agent/lib/`, and
`agent/hooks/` finds **zero** readers. `process-skill-validator.ts` checks only
internal coherence — that every capability id referenced by a state is declared.
Nothing resolves `capability.tool` to a real tool, `role.subagent` to a real
subagent, or `approval: human` to the runtime's approval mechanism.

The runtime's approval primitive (`eve/tools/approval`) works across web and
iMessage today and is wired to **1 of 11 tools** (`save_memory`).

`Approval` is a function, not an enum:

```ts
type Approval<TInput> = (ctx: ApprovalContext<TInput>) => ApprovalStatus | Promise<ApprovalStatus>
```

`ApprovalContext` extends `SessionContext` and carries `toolInput`, `toolName`,
`callId`, and `approvedTools`. `ApprovalStatus` allows `approved` and `denied`
with a `reason`; `user-approval` (escalate to a human) explicitly has
`reason?: never`, so an escalation cannot carry its justification inline.

---

## Baseline data

Snapshot in [`tests/fixtures/current-process/`](../tests/fixtures/current-process/).
Test data, not production — the institution has never run for real.

| Table | Rows |
|---|---:|
| processes | 5 (3 exploratory, 2 typed on `generic-request`) |
| process_acts | 16 |
| cards | 3 |
| process_events | 11 |
| skill_candidates | 1 |
| employee_runs | **0** |

Two observations worth carrying into Marco 3:

**`employee_runs` is empty while the acts say otherwise.** The ledger holds two
`employee_assigned` and one `employee_completed`, and `process_events` holds two
`subagent.called` and one `subagent.completed`. The projection was never
written. Also: two delegations were assigned and only one returned.

**Typed processes have no cards.** All 3 cards belong to the two exploratory
processes. The two Skill-typed processes — including one that ran to
`current_state: completed` — produced none, so the `card:` block in
`process.yaml` does not reach the projection.

---

## Not verified

- Whether historical stream events are re-readable, or whether the hook is
  forward-only. The client exposes `session` and the runtime publishes
  `GET /eve/v1/session/:sessionId/stream`, but replay-from-cursor was not
  tested. This decides whether precedent can be backfilled or only accumulated.
- Whether `AgentInfoSkillEntry.markdown` preserves frontmatter or returns the
  body only. Moot for the plan — the contract gets its own transport either way.
- Anything about the LAB 8GB / LAB 512 inference endpoints. No connection was
  attempted.

## Not implemented

Discussed in design and deliberately absent from this baseline: the generic
handoff (`WorkAssignment` / `WorkDelivery`), Skill-driven reduction, the
institution catalog endpoint, approval at the boundary, remote responsibles,
evals, and schedules.
