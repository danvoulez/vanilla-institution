# Vanilla Institution Template

A generic executable institution baseline built on Eve and Nuxt. Not a personal assistant. Not a chatbot. An institution that opens processes, delegates work to temporary employees, records append-only acts, and learns reusable procedures (Skills).

## What this is

This template implements the **Eve Institution Trilogy** pattern:

- **Processes** — durable records of work on a problem. Exploratory (no Skill exists yet) or typed (pins an existing Skill).
- **Acts** — append-only, hash-chained canonical events. Findings, evidence, decisions, status changes. Chat text is not admitted truth.
- **Cards** — human-readable projections of process state. Show the problem, mode, responsible, next action, and checkpoint history.
- **Checkpoints** — attributable attestations at consequential handoffs. Accept, return, reject, or escalate.
- **Employees** — temporary Eve subagents (operator, reviewer, process-designer) delegated bounded work.
- **Skills** — reusable procedures. A successful exploratory path may be proposed as a Skill candidate, reviewed, and published for future typed processes.

> The AI proposes. The person judges. The institution admits. The process proves.

For why an agent runtime can be read as a company at all — and the rule that
keeps the two from drifting apart — see
[From Eve to Institution](./docs/FROM-EVE-TO-INSTITUTION.md).

## Features

### Web Chat — Institutional Interface

Chat with the institution in the browser. Threads persist across sessions. Tool calls render in real time. `save_memory` proposals require explicit approval.

### Processes UI

Dedicated pages for browsing processes (`/processes`), viewing process detail with act timeline and cards (`/processes/[id]`), and reviewing Skill candidates (`/skills`).

### Slack — Same Institution, Different Surface

DMs and @mentions on Slack. Link your Slack account to your web profile so context follows you across channels.

### iMessage — Text the Institution

Reach the institution over iMessage via [Sendblue](https://chat-sdk.dev/adapters/vendor-official/sendblue). Add your phone number in **Profile**, then message the Sendblue line.

### GitHub — Repos, PRs, and CI

Connect GitHub via Vercel Connect. Ask about repositories, pull requests, issues, and workflows.

### Linear — Issues On Demand

Connect Linear via Vercel Connect MCP. Ask about issues, projects, and cycles.

### Long-Term Memory — User Context

Raycast-style import from ChatGPT or other assistants. Five fixed categories, one prose block each. Edit, delete, or let the institution propose updates via `save_memory`.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│              Web chat · Slack DMs / mentions · iMessage           │
└───────────────────────────────┬─────────────────────────────────┘
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│              Eve institution (channels, tools, skills, subagents) │
└───────────────────────────────┬─────────────────────────────────┘
                                │ /api/internal/* (Bearer auth)
                                ▼
┌─────────────────────────────────────────────────────────────────┐
│         Nuxt (UI + Nitro API + Better Auth + SQLite)           │
│         Processes · Acts · Cards · Employee Runs · Skills        │
└───────────────────────────────┬─────────────────────────────────┘
                                ▼
                      Vercel Connect (Linear, Slack)
```

On Vercel, two services deploy from [`vercel.json`](vercel.json): `web` (Nuxt) and `eve` (agent runtime).

## Quick Start

### Self-hosting

**Requirements:** Node.js 24+, pnpm

```bash
git clone <your-fork>
cd vanilla-institution-template

pnpm install
cp .env.example .env
pnpm db:migrate
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000), create an account, and start a conversation.

**Required environment variables:**

```bash
BETTER_AUTH_SECRET=...       # openssl rand -base64 32
BETTER_AUTH_URL=http://localhost:3000
INTERNAL_API_SECRET=...      # openssl rand -base64 32 — same on web + eve
```

See [ENVIRONMENT.md](./docs/ENVIRONMENT.md) for the full reference.

Fresh local database:

```bash
rm -rf .data/db && pnpm db:migrate
```

## Institutional Concepts

### Process

A process begins with a need, problem, or question. Every process is either:
- **Exploratory** — no adequate published Skill exists; the institution investigates and discovers a path.
- **Typed** — pins an existing published Skill; applies accumulated institutional competence.

### Act

Acts are the canonical institutional record. They are append-only and hash-chained. Corrections append new acts; they do not erase the earlier record. Use `admit_process_act` to record findings, evidence, decisions, and status changes.

### Card

A card is a projection of process state — a human-readable work interface showing the problem, mode, responsible, next action, and checkpoint history. Cards may change as the process advances. The act history remains append-only.

### Checkpoint

A checkpoint is an attributable attestation at a consequential handoff. Decisions: submitted, accepted, returned, rejected, or escalated. Use `record_checkpoint` to record them.

### Employee

Employees are temporary Eve subagents delegated bounded work:
- **operator** — performs bounded work and returns structured output
- **reviewer** — judges submitted work at checkpoints
- **process-designer** — converts successful exploratory paths into Skill candidates

### Skill

Skills are the institution's reusable procedures — known process types. Eve loads them on demand. A successful exploratory path may be proposed as a Skill candidate via `propose_skill_candidate`. After review and approval, it becomes a published Skill that future typed processes can pin.

## Customization

See the [Customization Guide](./docs/CUSTOMIZATION.md) for how to:

- Rename your institution (name, branding)
- Change the AI model
- Add tools, skills, and subagents
- Configure Slack, iMessage, and Linear integrations
- Add new process types and Skills
- Theme the UI
- Deploy your fork

## Development

```bash
pnpm dev          # Nuxt + Eve (eve/nuxt module — see Eve docs)
pnpm typecheck    # TypeScript check
pnpm build        # Production build
pnpm db:generate  # Generate Drizzle migrations
pnpm db:migrate   # Apply migrations
```

See [AGENTS.md](./AGENTS.md) for notes aimed at AI coding assistants.

## Built With

- [Eve](https://eve.dev) — Durable agent framework
- [Nuxt](https://nuxt.com) — Full-stack Vue framework
- [Nuxt UI](https://ui.nuxt.com) — UI component library
- [NuxtHub](https://hub.nuxt.com) — SQLite database
- [Better Auth](https://www.better-auth.com) — Authentication
- [Drizzle ORM](https://orm.drizzle.team) — Type-safe database queries
- [Vercel Connect](https://vercel.com/docs/connect) — Linear and Slack integrations

## Credits

Derived from [vercel-labs/personal-agent-template](https://github.com/vercel-labs/personal-agent-template) (MIT), which this project reinterprets: the same stack, rebuilt around an executable institution rather than a personal agent. The original copyright notice is retained in [LICENSE](./LICENSE).

## License

[MIT](./LICENSE)
