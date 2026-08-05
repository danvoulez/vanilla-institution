# Vanilla Institution Template

A generic executable institution baseline built with Eve and Nuxt. Opens processes, delegates work to temporary employees, records append-only acts, and learns reusable procedures (Skills).

## Quick Reference

| Command | Description |
|---------|-------------|
| `pnpm install` | Install dependencies |
| `pnpm dev` | Start Nuxt + Eve dev server |
| `pnpm build` | Production build |
| `pnpm typecheck` | TypeScript check |
| `pnpm db:generate` | Generate Drizzle migrations |
| `pnpm db:migrate` | Apply migrations |

## Structure

```
vanilla-institution-template/
├── agent/              # Eve institution (channels, tools, skills, subagents, connections)
│   ├── agent.ts        # Institution model config
│   ├── instructions.ts # Dynamic instructions (memory + channel context)
│   ├── lib/            # base-instructions, internal-api, process-internal
│   ├── channels/       # eve, slack, sendblue (iMessage)
│   ├── tools/          # open_process, query_process, admit_process_act, record_checkpoint, propose_skill_candidate, propose_process_skill, validate_process_skill, publish_process_skill, submit_process_event, save_memory, github
│   ├── skills/         # problem-intake, exploratory-process, checkpoint-review, skill-promotion, generic-request (process-skill/v1)
│   ├── subagents/      # operator, reviewer, process-designer
│   ├── hooks/          # process-driver (deterministic process movement from durable events)
│   └── connections/    # linear (Vercel Connect MCP)
├── app/                # Nuxt UI (pages, components, composables)
│   ├── pages/          # index, login, chat, settings, processes, skills
│   └── composables/    # useProcesses, useSkillCandidates, useMemory, etc.
├── server/             # Nitro API, Drizzle schema, server utils
│   ├── api/            # processes, cards, process-acts, skill-candidates, internal
│   ├── db/schema/      # processes, process-acts, cards, employee-runs, skill-candidates + existing
│   ├── schemas/        # Zod validation schemas
│   └── utils/          # process-intake, act-admission, process-projection, checkpoint, skill-promotion, employee-runs
├── shared/             # Cross-layer types and helpers
│   ├── types/          # process, process-act, card, employee-run, checkpoint, skill-candidate
│   └── agent.ts        # Institution identity
└── docs/               # Architecture, environment, customization
```

## Documentation

Read the first two before proposing architecture. Most wrong turns here come
from not knowing what the Eve runtime already does.

- [From Eve to Institution](docs/FROM-EVE-TO-INSTITUTION.md) — what this is and why; the reinterpretation, and the rule that nothing the runtime already knows gets redeclared
- [Current state](docs/CURRENT-STATE.md) — what is verified to exist, taken against the installed runtime rather than published docs
- [Architecture](docs/ARCHITECTURE.md) — System design, request flows, internal API
- [Environment](docs/ENVIRONMENT.md) — Environment variables
- [Customization](docs/CUSTOMIZATION.md) — Rename institution, add tools, integrations
- [README](README.md) — Quick start and feature overview

## Eve Framework

This project uses Eve v0.20.0 with a Nuxt frontend (`eve/nuxt` module). Before writing agent code, read the relevant guide in `node_modules/eve/dist/docs/public/`.

Key APIs:
- `defineAgent` — agent configuration (`agent/agent.ts`)
- `defineTool` — tool definitions (`agent/tools/*.ts`)
- `defineSkill` / SKILL.md — skill definitions (`agent/skills/<name>/SKILL.md`)
- `defineHook` — stream event hooks (`agent/hooks/*.ts`)
- `defineSchedule` — cron schedules (`agent/schedules/*.ts`)
- Subagents — `agent/subagents/<id>/agent.ts` with own instructions, tools, skills

## Institutional Pattern

The institution operates on this cycle:

1. **Problem intake** — a person submits a need. The institution opens a process (exploratory or typed).
2. **Work delegation** — the institution delegates bounded work to temporary employees (operator subagent).
3. **Act admission** — findings, evidence, and decisions are admitted as append-only, hash-chained acts.
4. **Checkpoint review** — at consequential handoffs, a reviewer subagent judges the work (accept/return/reject/escalate).
5. **Closure** — the process completes, is cancelled, or fails.
6. **Skill promotion** — a successful exploratory path may be proposed as a Skill candidate, reviewed, and published.

## Process Driver (hooks + reducer)

The LLM does the work. The process driver ensures the process moves — independent of whether the LLM remembers the next administrative step.

```text
Eve durably records an event
→ process-driver hook (agent/hooks/process-driver.ts) receives it
→ hook posts to POST /api/internal/process-events
→ deterministic reducer (server/utils/process-reducer.ts) deduplicates and applies transition
→ if typed process: validate event against pinned Skill state machine
→ institutional act admitted, process state advances
```

The hook subscribes to 9 Eve stream events: `message.received`, `subagent.called`, `action.result`, `input.requested`, `subagent.completed`, `turn.failed`, `session.failed`, `session.waiting`, `session.completed`.

Hooks know only the session an event came from, never a process id. The reducer correlates a session to a process via `processes.root_session_id` (set when `open_process` receives the session id, which `agent/instructions.ts` injects into the model's context) and via `employee_runs.child_session_id` for delegated turns. Events that resolve to no process — ordinary chat — are recorded and ignored.

The reducer is idempotent: a unique index on `process_events (session_id, event_key)` makes each event's claim atomic, and the claim is released if the work behind it fails so the event is retried rather than lost.

## Process Skill Contract v1

A Process Skill defines a process type as a state machine. Each Skill is a directory:

```text
agent/skills/<process-type-id>/
├── SKILL.md        # Eve-native: description + Markdown body with state instructions
└── process.yaml    # Institution contract: states, transitions, capabilities, roles, completion
```

The reducer reads `process.yaml` to validate events and apply transitions. The LLM reads `SKILL.md` to know what work to do in each state.

Key tools:
- `propose_process_skill` — propose complete SKILL.md + process.yaml, returns validation
- `validate_process_skill` — validate against 18-rule contract
- `publish_process_skill` — write to filesystem (needs a writable checkout; returns 501 on a read-only serverless filesystem)
- `submit_process_event` — submit an event to the reducer for state-machine validation

Example: [`agent/skills/generic-request/`](agent/skills/generic-request/) — intake → execution → review → completed.

See [Architecture → Process Skill Contract v1](docs/ARCHITECTURE.md#process-skill-contract-v1) for the full contract.

## Internal API Pattern

The Eve agent calls Nuxt over HTTP:

```
agent/lib/process-internal.ts  →  /api/internal/*  →  server/utils/*
```

Authenticated with `Authorization: Bearer <INTERNAL_API_SECRET>`. See [`server/utils/internal-api.ts`](server/utils/internal-api.ts).

Internal routes:
- `POST /api/internal/process` — open a process
- `GET /api/internal/process` — query process state (acts, cards, employee runs)
- `POST /api/internal/process-act` — admit an act
- `POST /api/internal/checkpoint` — record a checkpoint
- `POST /api/internal/skill-candidate` — propose a Skill candidate
- `POST /api/internal/process-events` — ingest a durable Eve event (hook-driven)
- `POST /api/internal/process-skills/validate` — validate a proposed Process Skill
- `POST /api/internal/process-skills/publish` — publish a Process Skill to the filesystem
- `GET /api/internal/process-skills` — read a published Process Skill

## Database

15 tables total (10 original + 5 institutional):

**Institutional:**
- `processes` — process records (problem, mode, status, skill ref)
- `process_acts` — append-only, hash-chained act history
- `cards` — process state projections
- `employee_runs` — temporary employee delegation records
- `skill_candidates` — proposed Skills from successful exploratory processes
- `process_events` — deduplication table for idempotent event ingestion (hook-driven)

**Existing (unchanged):**
- `user`, `account`, `session`, `verification` — Better Auth
- `threads` — chat threads
- `user_profiles`, `user_memory` — profile and memory
- `slack_links`, `slack_link_codes` — Slack connection
- `phone_links` — iMessage/Sendblue connection

## Memory Flow

1. **Session injection** — [`agent/instructions.ts`](agent/instructions.ts) on `session.started`
2. **Agent save** — [`agent/tools/save_memory.ts`](agent/tools/save_memory.ts) with web approval UI
3. **Profile UI** — import, view, edit, delete on Settings → Profile

Memory is user context (personal preferences), not institutional records. Process acts, decisions, and history live in the `process_acts` table, not in memory.

## Customization Checklist

- [`shared/agent.ts`](shared/agent.ts) — institution identity
- [`agent/lib/base-instructions.ts`](agent/lib/base-instructions.ts) — institutional instructions
- [`agent/agent.ts`](agent/agent.ts) — AI model
- [`agent/channels/slack.ts`](agent/channels/slack.ts) — Slack Connect slug
- [`agent/skills/`](agent/skills/) — add new Skills (SKILL.md with YAML frontmatter)
- [`agent/subagents/`](agent/subagents/) — add new employee roles
- [`agent/tools/`](agent/tools/) — add new institutional tools

See [docs/CUSTOMIZATION.md](docs/CUSTOMIZATION.md) for details.
