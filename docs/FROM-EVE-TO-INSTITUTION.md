# From Eve to Institution

## What we are building

This document explains why this repository exists and what it is trying to be.
It is not a plan and not a status report — [CURRENT-STATE.md](./CURRENT-STATE.md)
holds the verified baseline, and the milestones live in the issue tracker. This
is the reasoning that makes the rest legible.

Read it before proposing architecture. Most wrong turns here come from not
knowing what the runtime already does.

---

## 1. The observation

Eve is a filesystem-first framework for durable backend AI agents. Its founding
rule is stated plainly in its own reference:

> Identity comes from the path. You never write a `name` or `id` field on a
> `define*` call.

`agent/tools/get_weather.ts` *is* the tool `get_weather`. `agent/subagents/
researcher/agent.ts` *is* the subagent `researcher`. There is no registry, no
declaration step, no manifest to keep in sync. The directory is the thing.

That property is what makes this project possible. A registry describes an
organization. A filesystem, under this rule, **is** one.

Everything follows from taking that literally.

---

## 2. The reinterpretation

An agent runtime, read one layer of abstraction down, is a company.

| Eve | Institution |
|---|---|
| the agent | the institution itself |
| subagent | an employee — a role, with its own tools and instructions |
| tool | a capability the institution can exercise |
| connection | a relationship with an outside party |
| channel | a door: where work arrives |
| skill | a **type of process** the institution admits as recurring |
| session, turn, step | execution — ephemeral |
| stream event | something that happened, durably recorded |
| schedule | the institution's own clock |
| eval | proof that a procedure still holds |

This is not a metaphor laid over the runtime. It is a reading of it. Every row
above already exists as a directory or a type; none of it needed to be invented.

What the institution adds on top is a small number of things the runtime
deliberately does not have opinions about: **processes**, **acts**, **cards**,
**checkpoints**, and **responsibility**.

---

## 3. What is durable, and what is not

This is the distinction that most shapes the design, and the easiest one to get
wrong.

**The chair is durable. Whoever sits in it is not.**

An employee is a directory: `agent/subagents/<role>/`, holding an `agent.ts`
that declares which inference occupies the chair, an `instructions.md` that is
its personality, and its own `tools/`, `skills/`, and `connections/` — its
authority. That directory persists, is versioned, and is visible in the
institution's own introspection.

The model is not the employee. Inference is summoned, embodies the file, does
bounded work, and disappears. Nothing about it is durable, and treating it as
durable produces the wrong abstraction: *the agent*, which does not exist. What
exists is a chair, a dossier, and a moment of intelligence passing through.

Two consequences fall out immediately, and both are load-bearing:

**Escalation is a change of chair, not a bigger model in the same seat.** A
model is a compile-time property of the file. A junior chair and a senior chair
are two directories — differing not only in the inference they declare but in
the tools they hold. That difference in authority is what makes one senior.

**Machine unavailability and occupant incapacity are the same institutional
event.** If a chair does not deliver, the institution escalates. It does not
need to know whether the model was wrong or the machine was off. This deletes an
entire category of infrastructure — health checks, circuit breakers, retry
queues — because the institution already knows what to do when a responsible
fails to deliver.

---

## 4. The process is the unit

A process is the durable thing. Models, subagents, and humans are temporary
responsibles who receive a dossier, produce a delivery, and record a checkpoint.

```
problem arrives
  → process opened, typed by a Skill (or exploratory, if no Skill fits)
  → a responsible is assigned
  → dossier packed and handed over
  → work happens
  → delivery submitted
  → checkpoint: accepted, returned, rejected, or escalated
  → next responsible, or done
```

The whole chain is append-only. The choice of which model to call is itself an
act in it, which is what lets anyone ask later: why was the small model chosen,
what did it receive, what did it manage to produce, why was that judged
insufficient, and did the larger one get a better dossier or the same one.

**History is not ambient.** Eve never leaks a parent's conversation into a
delegation — the parent packs what the next responsible needs. This is better
than inheritance, not worse: a handoff becomes a *document*, and
`inputDigest`/`outputDigest` make it provable. If a larger model solved a problem
from the same dossier, the constraint was capability. If it needed a richer
dossier, the failure was the institution's packing, not the model. That
distinction is precedent of the highest value, and it exists only because
context does not bleed.

---

## 5. How the institution learns

A digital company starts by approving almost everything. Nearly all work is
extra-Skill at first: there is no procedure, so a person judges each case.

Over time, exceptions accumulate a shape. A successful exploratory path is
proposed as a Skill candidate, reviewed, and published. The next process of that
kind is *typed* — it pins that Skill, follows its states, and needs a human only
where the Skill says so.

That is the loop the whole system exists to run:

```
exception  →  pattern  →  proposed Skill  →  reviewed  →  published
           →  processes typed by it  →  fewer exceptions
           →  the remaining exceptions are the next pattern
```

Three things make this more than wishful thinking:

**Skills are packages, not prose.** A process type is a directory: `SKILL.md`
for humans and models, a machine-readable contract beside it, and tests. All
three audiences read the same package.

**Rule changes are backtested.** A proposed Skill is a state machine, and the
history is a stream of recorded events. Replaying past processes through a
candidate contract is *deterministic* — it answers whether the new rule would
have covered the exceptions that motivated it, and whether it would also have
swallowed cases that correctly needed a person. That turns "these twelve
exceptions look like a rule" into evidence.

**Approval level is the dial, not a ladder.** A capability declares which
resolver decides it: `none`, `policy`, or `human`. Early on, most are `human`.
As a Skill earns confidence, capabilities move. But `none` is not "more mature"
than `human` — a payment above a threshold can require a person forever. The
resolver is a function of the actual call, not a rung.

---

## 6. The discipline

Two rules, and they are the reason this document exists.

### Derive from the runtime. Never redeclare.

> If an institutional fact can be derived from the runtime's own surface,
> deriving it is mandatory. If it cannot, it is history, and history goes to the
> database.

The database holds what happened: acts, cards, checkpoints, employee runs,
processes, and immutable references to the definitions that governed them. It
never holds a second copy of a definition the runtime already owns.

The failure mode this prevents has a signature: a hand-maintained array with a
comment saying it must match a directory. Institutional coherence delegated to
someone remembering to mirror the filesystem into TypeScript. When you find one,
the fix is to invert it — let the runtime declare what exists, and keep only the
annotations it genuinely cannot know.

### Use all of it.

The engine was built and tested by people who do this professionally. Ours was
not. Everything it offers should be used — not selectively, not later.

What it already gives, so that nobody rebuilds it:

| Capability | Where |
|---|---|
| Durable execution, crash recovery, replay | every turn is a workflow; completed steps never re-run |
| Append-only conversation history, in order | guaranteed by the session |
| Parking on human approval, OAuth, or a subagent, holding no compute | built in |
| Human-in-the-loop approval, cross-channel | `eve/tools/approval` |
| Session-scoped durable state | `defineState` |
| Introspection of the entire authored surface | `eve info`, `GET /eve/v1/info` |
| An eval harness with thresholds, tags, and JUnit | `eve eval` |
| Recurring work on a cron | `agent/schedules/` |
| Capabilities resolved per caller at runtime | `defineDynamic` |
| Delegation to another deployment | `defineRemoteAgent` |
| 27 durable stream event types | see [CURRENT-STATE.md](./CURRENT-STATE.md) |

Before building anything, check whether the runtime already does it. Check
against the **installed version**, by reading its types — not against published
documentation, which may describe a different release. This is not pedantry: a
change proposed during design would have moved the process contract into skill
frontmatter, and a two-minute experiment showed the runtime rejects unknown
frontmatter keys with a fatal diagnostic. Reasoning would have shipped it.

---

## 7. What this is not

**Not a chatbot, and not a personal assistant.** The institution opens
processes, delegates bounded work, and records what it committed to. Chat is one
door among several.

**Not a workflow builder.** There is no visual editor. Process types are
authored as packages and, eventually, created and edited through conversation —
with the diff, the backtest, and the human confirmation that publishing a rule
deserves.

**Not a parallel engine.** Nothing here re-implements durability, ordering,
retry, or transcript. Where the institution keeps its own ledger, it is because
a hash-chained record of *commitments* is a different object from a *transcript*
of what was said.

**Not an autonomy engine that decides on its own.** A model may advise; it does
not admit. Admission determines what precedent exists, precedent trains
whatever risk policy comes later, and a model that shapes its own evidence base
cannot be audited. Advice is recorded as an act by a chair, pinned to the model
that gave it, and never confused with a decision.

---

## 8. Where to start

1. [CURRENT-STATE.md](./CURRENT-STATE.md) — what is verified to exist, taken
   against the installed runtime. Read this before believing anything about the
   system's capabilities.
2. [`shared/schemas/eve-agent-info-v1.ts`](../shared/schemas/eve-agent-info-v1.ts)
   — the pinned runtime contract.
3. [`shared/schemas/eve-stream-events.ts`](../shared/schemas/eve-stream-events.ts)
   — all 27 events and what the institution does with each.
4. [ARCHITECTURE.md](./ARCHITECTURE.md) — the system as designed.
5. `agent/` — the institution itself. Start with `skills/`, then `subagents/`.

The order matters. The first two exist specifically so that the next person to
work here does not have to rediscover the runtime by reasoning about it.
