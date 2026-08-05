# Vanilla Institution Template — Architecture

> Back to [README](../README.md) | See also: [Environment](./ENVIRONMENT.md), [Customization](./CUSTOMIZATION.md)

This document describes the technical architecture of the Vanilla Institution Template — a generic executable institution built with Eve, Nuxt 4, and Better Auth.

## System overview

The app runs as two cooperating services on Vercel:

```mermaid
flowchart TB
  subgraph surfaces [User surfaces]
    web[Web chat — Nuxt]
    slack[Slack DMs and mentions]
    imessage[iMessage — Sendblue]
  end

  subgraph eve [Eve institution — agent/]
    channels[Channels: eve · slack · sendblue]
    tools[Tools: open_process · query_process · admit_process_act · record_checkpoint · propose_skill_candidate · save_memory]
    skills[Skills: problem-intake · exploratory-process · checkpoint-review · skill-promotion]
    subagents[Subagents: operator · reviewer · process-designer]
    hooks[Hooks: process-driver]
    connections[Connections: Linear MCP]
  end

  subgraph nuxt [Nuxt app — app/ + server/]
    api["/api/* — public API"]
    internal["/api/internal — agent-only"]
    auth[Better Auth]
    db[(NuxtHub SQLite — Drizzle)]
  end

  connect[Vercel Connect — Linear · Slack]

  surfaces --> eve
  eve -->|"HTTP + Bearer INTERNAL_API_SECRET"| nuxt
  api --> db
  internal --> db
  auth --> db
  nuxt --> connect
```

| Vercel service | Entry | Role |
|----------------|-------|------|
| `web` | `/` | Nuxt UI + Nitro API |
| `eve` | `/_eve_internal/eve` | Eve institution runtime |

Configured in [`vercel.json`](../vercel.json).

## Project structure

```
vanilla-institution-template/
├── agent/                    # Eve institution
│   ├── agent.ts              # Model and institution config
│   ├── channels/             # eve (web), slack, sendblue
│   ├── tools/                # open_process, query_process, admit_process_act, record_checkpoint, propose_skill_candidate, save_memory, github
│   ├── skills/               # problem-intake, exploratory-process, checkpoint-review, skill-promotion
│   ├── subagents/            # operator, reviewer, process-designer
│   ├── hooks/                # process-driver (deterministic process movement)
│   ├── connections/          # Linear MCP
│   ├── lib/                  # base-instructions, memory-internal, slack-internal, process-internal
│   └── instructions.ts       # session.started hooks (memory + channel injection)
├── app/                      # Nuxt frontend
│   ├── pages/                # index, login, chat, settings, processes, skills
│   ├── components/           # chat UI, profile, integrations, navbar
│   └── composables/          # useProcesses, useSkillCandidates, useMemory, useProfile, chat providers
├── server/                   # Nitro API
│   ├── api/                  # Public + internal routes (processes, cards, acts, skills)
│   ├── db/                   # Drizzle schema + migrations
│   ├── schemas/              # Zod validation schemas
│   └── utils/                # process-intake, act-admission, process-projection, checkpoint, skill-promotion, employee-runs, memory, profile, auth
├── shared/                   # Cross-layer types and helpers
│   ├── agent.ts              # Institution identity
│   └── types/                # process, process-act, card, employee-run, checkpoint, skill-candidate, memory, profile, thread
└── docs/                     # Documentation
```

## Institutional request flows

### Process intake

1. Person submits a need via web chat, Slack, or iMessage
2. Institution follows `problem-intake` Skill
3. Calls `open_process` tool → `POST /api/internal/process`
4. Admits initial act via `admit_process_act` → `POST /api/internal/process-act`
5. Creates card via `POST /api/cards`
6. Process is now open with mode (exploratory or typed)

### Work delegation

1. Institution follows `exploratory-process` Skill
2. Delegates bounded work to **operator** subagent
3. Operator performs work, admits findings via `admit_process_act`
4. Institution reviews output, updates cards

### Checkpoint review

1. Institution follows `checkpoint-review` Skill
2. Delegates to **reviewer** subagent (separate from operator)
3. Reviewer records checkpoint via `record_checkpoint` → `POST /api/internal/checkpoint`
4. Card status updates based on decision (accepted/returned/rejected/escalated)

### Skill promotion

1. Institution follows `skill-promotion` Skill
2. Delegates to **process-designer** subagent
3. Process-designer writes SKILL.md, proposes via `propose_skill_candidate` → `POST /api/internal/skill-candidate`
4. Candidate enters "draft" status, pending human review
5. Human reviews at `/skills`, approves or rejects via `PATCH /api/skill-candidates/[id]`

## Process driver (hooks + reducer)

The LLM does the work. The process driver ensures the process moves — independent of whether the LLM remembers the next administrative step.

```text
Eve durably records an event
→ process-driver hook receives it
→ hook posts to /api/internal/process-events
→ deterministic reducer validates (dedup via event key)
→ if typed process: validate event against pinned Skill state machine
→ reducer appends institutional act
→ reducer updates process state and card projections
→ process state advances
```

### Hook

[`agent/hooks/process-driver.ts`](../agent/hooks/process-driver.ts) subscribes to 9 Eve stream events:

| Eve event | Institutional consequence |
|---|---|
| `message.received` | Records the originating problem/intake as an act |
| `subagent.called` | Assigns responsibility, admits `employee_assigned` act, creates card |
| `action.result` | Records capability result as an act |
| `input.requested` | Marks process as waiting for human checkpoint |
| `subagent.completed` | Closes worker checkpoint, admits `employee_completed` act |
| `turn.failed` / `session.failed` | Records failure, creates recovery work |
| `session.waiting` | Parks process deterministically |
| `session.completed` | Proposes closure only if process is still open |

Hooks are observe-only with respect to the model — they cannot inject instructions. Their role is to make process movement independent of LLM memory.

### Session correlation

A hook knows the session an event came from; it does not know a process id. The reducer resolves one from the other:

1. `processes.root_session_id` — set when `open_process` is called with the session id.
2. `employee_runs.child_session_id` — recorded on `subagent.called`, so events from a delegated turn resolve back to the parent process.

This is why the session id has to reach the model. [`agent/instructions.ts`](../agent/instructions.ts) injects it as a **Session context** block at `session.started`, and the model passes it to `open_process` and `submit_process_event`. A process opened without a session id still works for direct tool calls, but hook-driven events from that conversation resolve to no process and are recorded and ignored.

Ordinary chat that never opens a process also resolves to no process. That is the expected outcome, not an error.

### Reducer

[`server/utils/process-reducer.ts`](../server/utils/process-reducer.ts) is the deterministic core:

1. Resolves the process — by explicit `processId`, otherwise by session correlation
2. Derives a composite event key (`processId:eventType:eventName:callId:turnId:sequence:stepIndex`)
3. Claims the event by inserting into `process_events`; a losing insert returns `duplicate`
4. If the process has a pinned Skill (typed process), loads the Skill contract from the snapshot
5. If the event has an `eventName`, validates it against the current state's `accepts` list
6. If accepted, applies the declared `transition` and moves the process to the target state
7. If the target state is terminal, closes the process with the state's declared `disposition`
8. Projects the target state's `card:` block, when it declares one
9. For exploratory processes (no pinned Skill), falls back to event-type-based act admission
10. Admits the appropriate institutional act via `admitAct`

The reducer is idempotent. The claim is released if the work behind it throws, so a failed event is retried rather than silently lost.

### Deduplication table

`process_events` stores one row per ingested event under a **unique** index on `(session_id, event_key)`. The reducer claims an event by inserting there, so a duplicate delivery loses the race at the database rather than in a check-then-insert window.

The event key includes the process id and the turn/sequence coordinates. Both matter: the same event name is legitimately submitted against many processes, and a state machine revisits states — `review.rejected → execution → work.submitted → review.rejected` is a normal path, and a key that ignored occurrence would swallow every submission after the first.

## Process Skill Contract v1

A Process Skill defines a process type as a state machine. The Skill is the normative contract — the reducer reads it to validate transitions; the LLM reads it to know what work to do.

### File structure

Each Process Skill is a directory under `agent/skills/`:

```text
agent/skills/<process-type-id>/
├── SKILL.md        # Eve-native: description frontmatter + Markdown body with state instructions
└── process.yaml    # Institution contract: states, transitions, capabilities, roles, completion
```

`SKILL.md` is what Eve loads (native skill format). `process.yaml` is what the process driver reads (institution contract). This separation keeps Eve's skill discovery clean while allowing the institution to define its own state machine schema.

### process.yaml structure

```yaml
schema: process-skill/v1
id: <stable-identifier>          # must match directory name
title: <human name>
version: <semver>
status: draft | published | deprecated

purpose: <expected institutional result>

intake:
  schema: <JSON Schema for initial input>

output:
  schema: <JSON Schema for final result>

roles:
  - id: <role-id>
    title: <human title>
    subagent: <subagent-name>    # references agent/subagents/<name>/

capabilities:
  - id: <capability-id>
    kind: tool | connection | sandbox
    tool: <tool-name>            # for kind: tool
    approval: none | human | policy

initial_state: <state-id>

states:
  - id: <state-id>
    title: <human title>
    owner: <role-id>             # optional for terminal states
    card:
      title: <card title>
      objective: <card objective>
    capabilities: [<capability-id>, ...]
    accepts: [<event-name>, ...]
    transitions:
      <event-name>: <target-state-id>
    terminal: false | true
    disposition: completed | cancelled | failed   # terminal states only

subprocesses: []

completion:
  terminal_states: [<state-id>, ...]
  required_events:
    <terminal-state-id>: [<event-name>, ...]

learning:
  review_on_completion: true
  may_propose_patch: true
  may_propose_new_skill: false

extensions: {}
```

### How it works

1. **Typed process opened** — the process pins the Skill: `skillRef`, `skillVersion`, `skillHash`, `skillSnapshot`, and `currentState` (set to `initial_state`) are stored on the process record.
2. **LLM proposes events** — via `submit_process_event` tool, the LLM submits an event name (e.g., `request.clarified`, `work.submitted`, `review.accepted`).
3. **Reducer validates** — loads the pinned Skill snapshot, checks the current state's `accepts` list. If the event is accepted, applies the declared transition.
4. **State advances** — the process moves to the target state, and the state's `card:` block is projected as a card. If terminal, the process closes with the state's `disposition`.
5. **Rejected events** — if the event is not accepted in the current state, the reducer records an `event_rejected` act and the state does not change.

`disposition` says how a terminal state closes the process. Omit it and the reducer infers from the state id (`cancelled`/`aborted`/`abandoned` → cancelled, `failed` → failed, anything else → completed), so a terminal state named something else should declare it rather than rely on the guess.

### Validation (18 rules)

[`server/utils/process-skill-validator.ts`](../server/utils/process-skill-validator.ts) validates:

1. `description` present
2. `schema` recognized (`process-skill/v1`)
3. ID equals directory name
4. Version is valid semver
5. Exactly one initial state
6. At least one terminal state
7. State IDs unique
8. Role IDs unique
9. Capability IDs unique
10. All transitions point to existing states
11. All owners point to existing roles (terminal states may omit owner)
12. All state capabilities are declared
13. Every non-terminal state declares at least one transition, and every declared transition is also accepted (a transition the state does not accept can never fire; an accepted event with no transition warns, since it records without advancing)
14. Every terminal state appears in `completion.terminal_states`
15. Subprocesses reference published skills
16. Output compatible with completion
17. Body has a `### <state-id>` section for each non-terminal state
18. Unknown fields rejected (except in `extensions`)

### Creation and editing by chat

The LLM proposes the complete `SKILL.md` and `process.yaml` via `propose_process_skill`. The human reviews and confirms. The system validates and publishes via `publish_process_skill`. Published Skills are activated on the next Eve build/deploy — the filesystem remains the source of truth.

**Publishing needs a writable checkout.** `publish_process_skill` writes into `agent/skills/`, which only works where the repository working tree is writable. A serverless deployment has a read-only filesystem, so the route answers `501` there rather than failing opaquely. Run publishing against a local checkout and commit the result, or replace the filesystem write with a store your deployment can write to.

### Example: generic-request

[`agent/skills/generic-request/`](../agent/skills/generic-request/) is a complete example:

- States: `intake → execution → review → completed` (with `escalation` and `cancelled` paths)
- Roles: `operator`, `reviewer`
- Capabilities: `workspace.execute` (sandbox), `records.read` (tool), `records.write` (tool)
- Events: `request.clarified`, `work.submitted`, `work.blocked`, `review.accepted`, `review.rejected`, `escalation.resolved`, `process.cancelled`

## Request flows (surfaces)

### Web chat

1. User opens `/chat/[id]` — Nuxt loads thread via `/api/threads`
2. Chat streams through Eve's Nuxt module (`eve/nuxt`)
3. Tool calls render in [`MessageContentEve.vue`](../app/components/chat/message/MessageContentEve.vue)
4. `save_memory` shows approval UI ([`ToolSaveMemory.vue`](../app/components/chat/tool/ToolSaveMemory.vue))

### Session memory injection

1. Eve fires `session.started` ([`agent/instructions.ts`](../agent/instructions.ts))
2. Agent calls `GET /api/internal/memory?userId=...` with bearer token
3. [`agent/lib/memory-internal.ts`](../agent/lib/memory-internal.ts) builds prompt section
4. Appended to institution instructions for the session

Start a **new chat** after importing memory so injection picks up changes.

### Slack

1. Slack events hit Eve's slack channel ([`agent/channels/slack.ts`](../agent/channels/slack.ts))
2. Linked users map Slack ID → app user via `slack_links` table
3. Unlinked users get instructions to generate a link code in the web app
4. Link flow: web generates code → user DMs `link <code>` → agent consumes via internal API

### Sendblue (iMessage)

1. Sendblue delivers inbound messages to Eve's sendblue channel ([`agent/channels/sendblue.ts`](../agent/channels/sendblue.ts))
2. The sender's E.164 number maps to an app user via `phone_links` (set in **Settings → Profile**)
3. Unlinked senders receive instructions to add their number in the web app
4. Replies go back through Sendblue; tool approvals link to the web chat

## Internal API

Routes under `/api/internal/*` require:

```
Authorization: Bearer <INTERNAL_API_SECRET>
```

Validated in [`server/utils/internal-api.ts`](../server/utils/internal-api.ts).

| Route | Purpose |
|-------|---------|
| `GET /api/internal/memory` | Fetch user memory for session injection |
| `POST /api/internal/memory` | Save memory from agent tool |
| `GET /api/internal/phone/link` | Resolve phone number → app user |
| `GET /api/internal/slack/link/member` | Resolve Slack user → app user |
| `POST /api/internal/slack/link/consume` | Consume link code |
| `POST /api/internal/process` | Open a new process |
| `GET /api/internal/process` | Query process state (acts, cards, employee runs) |
| `POST /api/internal/process-act` | Admit an act into append-only history |
| `POST /api/internal/checkpoint` | Record a checkpoint attestation |
| `POST /api/internal/skill-candidate` | Propose a Skill candidate |
| `POST /api/internal/process-events` | Ingest a durable Eve event (hook-driven process movement) |

Agent-side clients live in `agent/lib/*-internal.ts`.

## Authorization

Two trust boundaries, and they are not the same.

**Public routes (`/api/*`)** authenticate the browser session and then authorize the target. A process id is not a capability: every public write that names a `processId` or `cardId` resolves ownership first — `assertProcessOwnedBy` for processes, `getCardForUser` for cards. This covers `POST /api/process-acts`, `POST /api/cards`, `PATCH /api/cards/[id]`, `POST /api/processes/checkpoint`, and `POST /api/skill-candidates`. Without those checks any signed-in user could append to another user's act history, which is exactly the record the institution treats as canonical.

**Internal routes (`/api/internal/*`)** are authorized by the shared `INTERNAL_API_SECRET` and trust their caller — the Eve service — completely. Note what that means: tools such as `open_process` and `query_process` take `userId` as a *model-supplied argument*, because Eve tool executors receive only their own arguments, with no session handle. The instructions inject the authenticated user id and tell the model to use it, but a sufficiently adversarial prompt could name a different one. Treat `INTERNAL_API_SECRET` as a full-trust credential and do not expose internal routes publicly. Deployments handling more than one tenant should carry the principal into the tool layer rather than relying on the model to quote it back.

## Act integrity

`process_acts` is append-only and hash-chained. Each act's hash covers the previous hash plus the act's id, process, type, actor, actor role, and payload — not the payload alone, so an act's type or actor cannot be rewritten without breaking the chain. The chain is read back in the same `(admitted_at, id)` order it is written in; `admitted_at` alone is a millisecond timestamp and would tie.

Chained hashes are tamper-*evident*, not tamper-proof: anything with write access to the database can rewrite the chain wholesale. The chain detects edits, it does not prevent them.

## Database

SQLite via [NuxtHub](https://hub.nuxt.com). Schema in [`server/db/schema/`](../server/db/schema/).

### Institutional tables

| Table | Purpose |
|-------|---------|
| `processes` | Process records (problem, mode, status, skill ref) |
| `process_acts` | Append-only, hash-chained act history |
| `cards` | Process state projections (title, kind, status, responsible, next action) |
| `employee_runs` | Temporary employee delegation records (role, task, status, result) |
| `skill_candidates` | Proposed Skills from successful exploratory processes |
| `process_events` | Deduplication table for idempotent event ingestion (hook-driven) |

### Existing tables

| Table | Purpose |
|-------|---------|
| `user` / `session` / `account` | Better Auth |
| `threads` | Chat threads |
| `user_profiles` | Name, timezone, phone, bio |
| `user_memory` | Long-term memory by category |
| `phone_links` | Phone ↔ app user mapping (Sendblue/iMessage) |
| `slack_links` | Slack ↔ app user mapping |
| `slack_link_codes` | Temporary link codes |

Migrations: `pnpm db:generate` → `pnpm db:migrate`.

## Memory model

- **Categories** — fixed set in [`shared/types/memory.ts`](../shared/types/memory.ts)
- **One block per category** — `setMemoryForCategory` replaces all rows for a category
- **Sources** — `import`, `agent`, `manual`
- **Import** — Raycast-style paste parser ([`server/utils/memory-import.ts`](../server/utils/memory-import.ts))
- **Not institutional records** — memory is user context (personal preferences). Process acts, decisions, and history live in `process_acts`, not in memory.

## Auth

[Better Auth](https://www.better-auth.com) with email/password. Config: [`server/utils/auth.ts`](../server/utils/auth.ts), route: [`server/api/auth/[...all].ts`](../server/api/auth/[...all].ts).

Global middleware: [`app/middleware/auth.global.ts`](../app/middleware/auth.global.ts).

## Eve docs

For channels, tools, connections, subagents, skills, hooks, schedules, and deployment details, read Eve guides in `node_modules/eve/dist/docs/public/`.
