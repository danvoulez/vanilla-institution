import { z } from "zod";

/**
 * The Eve runtime's durable stream-event vocabulary, as shipped in eve@0.20.0.
 *
 * Hooks fire after eve has accepted and durably recorded each event, so this is
 * the complete set of facts the runtime already keeps about a session. The
 * institution's job is to decide what each one means — not to re-record it.
 *
 * Every event carries `type`, a `data` payload, and an optional
 * `meta: { at }` timestamp that replays preserve.
 */

/** All 27 event types the installed runtime emits. */
export const EVE_STREAM_EVENT_TYPES = [
  "action.result",
  "actions.requested",
  "authorization.completed",
  "authorization.required",
  "compaction.completed",
  "compaction.requested",
  "input.requested",
  "message.appended",
  "message.completed",
  "message.received",
  "reasoning.appended",
  "reasoning.completed",
  "result.completed",
  "session.completed",
  "session.failed",
  "session.started",
  "session.waiting",
  "step.completed",
  "step.failed",
  "step.started",
  "subagent.called",
  "subagent.completed",
  "subagent.event",
  "subagent.started",
  "turn.completed",
  "turn.failed",
  "turn.started",
] as const;

export type EveStreamEventType = (typeof EVE_STREAM_EVENT_TYPES)[number];

/**
 * What the runtime asks for, as a discriminated union.
 *
 * This is the institution's act vocabulary at its source: exercising a
 * capability, summoning an employee, engaging an outside party, loading a
 * procedure. `callId` correlates the request with its `action.result`.
 *
 * eve exports `runtimeActionRequestSchema` for the same shape; this mirror
 * exists so the boundary stays independent of eve's internal module paths.
 */
export const runtimeActionRequestSchema = z.discriminatedUnion("kind", [
  z.object({
    callId: z.string(),
    input: z.unknown(),
    kind: z.literal("tool-call"),
    toolName: z.string(),
  }).passthrough(),
  z.object({
    callId: z.string(),
    description: z.string(),
    input: z.unknown(),
    kind: z.literal("subagent-call"),
    name: z.string(),
    nodeId: z.string(),
    subagentName: z.string(),
  }).passthrough(),
  z.object({
    callId: z.string(),
    description: z.string(),
    input: z.unknown(),
    kind: z.literal("remote-agent-call"),
    name: z.string(),
    nodeId: z.string(),
    remoteAgentName: z.string(),
  }).passthrough(),
  z.object({
    callId: z.string(),
    input: z.unknown(),
    kind: z.literal("load-skill"),
  }).passthrough(),
]);

export type RuntimeActionRequest = z.infer<typeof runtimeActionRequestSchema>;

/** A capability call ended. `rejected` is a denial, not a fault. */
export const actionResultStatusSchema = z.enum(["completed", "failed", "rejected"]);

/** How a connection authorization ended. */
export const authorizationOutcomeSchema = z.enum([
  "authorized",
  "declined",
  "failed",
  "timed-out",
]);

export const eveStreamEventMetaSchema = z.object({ at: z.string() }).passthrough();

/**
 * Envelope for one durable stream event.
 *
 * Payloads are validated only where the institution reads them. Everything else
 * passes through, so upstream additions do not break ingestion.
 */
export const eveStreamEventSchema = z.object({
  data: z.unknown().optional(),
  meta: eveStreamEventMetaSchema.optional(),
  type: z.enum(EVE_STREAM_EVENT_TYPES),
}).passthrough();

export type EveStreamEvent = z.infer<typeof eveStreamEventSchema>;

/** Payload shapes for the events the reducer actually reads. */
export const actionsRequestedDataSchema = z.object({
  actions: z.array(runtimeActionRequestSchema),
  sequence: z.number(),
  stepIndex: z.number(),
  turnId: z.string(),
}).passthrough();

export const actionResultDataSchema = z.object({
  error: z.object({ code: z.string(), message: z.string() }).passthrough().optional(),
  sequence: z.number(),
  stepIndex: z.number(),
  status: actionResultStatusSchema,
  turnId: z.string(),
}).passthrough();

export const subagentCalledDataSchema = z.object({
  callId: z.string(),
  childSessionId: z.string(),
  name: z.string(),
  sessionId: z.string(),
  toolName: z.string(),
  turnId: z.string(),
}).passthrough();

export const subagentCompletedDataSchema = z.object({
  callId: z.string(),
  output: z.string(),
  subagentName: z.string(),
}).passthrough();

export const authorizationCompletedDataSchema = z.object({
  name: z.string(),
  outcome: authorizationOutcomeSchema,
  reason: z.string().optional(),
  stepIndex: z.number(),
  turnId: z.string(),
}).passthrough();

export const stepCompletedDataSchema = z.object({
  sequence: z.number(),
  stepIndex: z.number(),
  turnId: z.string(),
  usage: z.object({
    cacheReadTokens: z.number().optional(),
    cacheWriteTokens: z.number().optional(),
    costUsd: z.number().optional(),
    inputTokens: z.number().optional(),
    outputTokens: z.number().optional(),
  }).passthrough().optional(),
}).passthrough();

/**
 * What the institution does with one runtime event.
 *
 * Observation and admission are different layers. The institution subscribes to
 * everything — that is what using the runtime means — but only some events are
 * facts it can later be held to. The rest stay as referenced evidence: the
 * runtime already stores them durably, and an act cites them by
 * `sourceEventId` rather than copying their content into the hash chain.
 *
 * `institutionalFact` names the act type an event may produce. `null` means the
 * event is observed and referenced, never admitted.
 *
 * Where the institution already admits an act type today — `message_received`,
 * `employee_assigned`, `employee_completed`, `session_waiting` — that name is
 * kept. Inventing a parallel vocabulary for facts the ledger already records
 * would be the same duplication this table exists to remove. Act types the
 * reducer and tools produce on their own (`state_transition`, `checkpoint`,
 * `finding`, `intake`, `skill_candidate_proposed`) are not runtime events and
 * do not appear here.
 */
export interface EventPolicy {
  /** Subscribe and record the correlation. Always true: nothing is ignored. */
  readonly ingest: boolean;
  /** The act type this event should be admitted as, or null to reference only. */
  readonly institutionalFact: string | null;
  /**
   * The act type the reducer emits today, when it differs from the target.
   *
   * Marco 0 records the gap rather than papering over it: renaming an act the
   * reducer already writes is Marco 3's job, and inventing a target nothing
   * emits would be the duplication this table exists to remove.
   */
  readonly emittedToday?: string;
  /** Whether the card projection should be refreshed. */
  readonly updatesProjection: boolean;
  /** Whether the pinned Skill's state machine may advance on this event. */
  readonly mayAdvanceState: boolean;
  /** Fields that tie this event to a process, a call, or a responsible. */
  readonly correlationFields: readonly string[];
}

/**
 * The admission table.
 *
 * Keyed on the full event union, so a new event type in a future eve release
 * fails the build until someone classifies it. That is deliberate: an
 * unclassified event is an institutional decision nobody made.
 */
export const EVENT_POLICY: Record<EveStreamEventType, EventPolicy> = {
  // — Acts and decisions. The precedent lives here. —

  // The request: which capability, which employee, which procedure, with what
  // input. Correlated to its result by callId.
  "actions.requested": {
    ingest: true,
    institutionalFact: "capability_requested",
    updatesProjection: true,
    mayAdvanceState: false,
    correlationFields: ["callId", "turnId", "stepIndex"],
  },
  // The outcome, including `rejected` — a denial is a decision, not a fault.
  "action.result": {
    ingest: true,
    institutionalFact: "capability_completed",
    updatesProjection: true,
    mayAdvanceState: true,
    correlationFields: ["callId", "turnId", "stepIndex"],
  },
  // The institution stopped and asked a person.
  "input.requested": {
    ingest: true,
    institutionalFact: "human_checkpoint_requested",
    updatesProjection: true,
    mayAdvanceState: false,
    correlationFields: ["callId", "turnId", "stepIndex"],
  },
  "authorization.required": {
    ingest: true,
    institutionalFact: "authorization_requested",
    updatesProjection: true,
    mayAdvanceState: false,
    correlationFields: ["name", "turnId", "stepIndex"],
  },
  // Carries `outcome` and `reason`: the decision arrives already justified.
  "authorization.completed": {
    ingest: true,
    institutionalFact: "authorization_decided",
    updatesProjection: true,
    mayAdvanceState: true,
    correlationFields: ["name", "turnId", "stepIndex"],
  },

  // — Delegation. Each responsible keeps its own chain. —

  "subagent.called": {
    ingest: true,
    institutionalFact: "employee_assigned",
    updatesProjection: true,
    mayAdvanceState: true,
    correlationFields: ["callId", "childSessionId", "sessionId"],
  },
  "subagent.started": {
    ingest: true,
    institutionalFact: null,
    updatesProjection: false,
    mayAdvanceState: false,
    correlationFields: ["callId"],
  },
  // Submission is not acceptance — a checkpoint decides that separately, which
  // is why the fact is the submission and not the employee's completion.
  "subagent.completed": {
    ingest: true,
    institutionalFact: "work_submitted",
    emittedToday: "employee_completed",
    updatesProjection: true,
    mayAdvanceState: false,
    correlationFields: ["callId"],
  },
  // Nests the child's entire stream. Admitting it here would duplicate the
  // chain at every level: the child admits in its own process context and the
  // two are linked by childSessionId.
  "subagent.event": {
    ingest: true,
    institutionalFact: null,
    updatesProjection: false,
    mayAdvanceState: false,
    correlationFields: ["callId"],
  },

  // — Process lifecycle. —

  "session.started": {
    ingest: true,
    institutionalFact: "execution_started",
    updatesProjection: true,
    mayAdvanceState: false,
    correlationFields: ["sessionId"],
  },
  // A session ending is not a process ending. The Skill decides completion.
  "session.completed": {
    ingest: true,
    institutionalFact: "execution_completed",
    updatesProjection: true,
    mayAdvanceState: false,
    correlationFields: ["sessionId"],
  },
  "session.failed": {
    ingest: true,
    institutionalFact: "execution_failed",
    updatesProjection: true,
    mayAdvanceState: true,
    correlationFields: ["sessionId"],
  },
  // The session parking is a runtime fact, not a commitment the institution can
  // be held to. It belongs in the card projection, not in the hash chain.
  "session.waiting": {
    ingest: true,
    institutionalFact: null,
    emittedToday: "session_waiting",
    updatesProjection: true,
    mayAdvanceState: false,
    correlationFields: ["sessionId"],
  },
  "turn.started": {
    ingest: true,
    institutionalFact: null,
    updatesProjection: false,
    mayAdvanceState: false,
    correlationFields: ["turnId"],
  },
  "turn.completed": {
    ingest: true,
    institutionalFact: null,
    updatesProjection: false,
    mayAdvanceState: false,
    correlationFields: ["turnId"],
  },
  "turn.failed": {
    ingest: true,
    institutionalFact: "execution_failed",
    updatesProjection: true,
    mayAdvanceState: true,
    correlationFields: ["turnId"],
  },
  "step.started": {
    ingest: true,
    institutionalFact: null,
    updatesProjection: false,
    mayAdvanceState: false,
    correlationFields: ["turnId", "stepIndex"],
  },
  // Carries `usage.costUsd`. Spend is a commitment, so it is admitted.
  "step.completed": {
    ingest: true,
    institutionalFact: "resources_consumed",
    updatesProjection: false,
    mayAdvanceState: false,
    correlationFields: ["turnId", "stepIndex"],
  },
  "step.failed": {
    ingest: true,
    institutionalFact: "execution_failed",
    updatesProjection: true,
    mayAdvanceState: true,
    correlationFields: ["turnId", "stepIndex"],
  },

  // — Production. Chat text is evidence, not admitted truth. —

  // Opens the problem. The only production event that can start a process.
  "message.received": {
    ingest: true,
    institutionalFact: "message_received",
    updatesProjection: true,
    mayAdvanceState: true,
    correlationFields: ["turnId"],
  },
  "message.appended": {
    ingest: false,
    institutionalFact: null,
    updatesProjection: false,
    mayAdvanceState: false,
    correlationFields: ["turnId", "stepIndex"],
  },
  "message.completed": {
    ingest: true,
    institutionalFact: null,
    updatesProjection: true,
    mayAdvanceState: false,
    correlationFields: ["turnId", "stepIndex"],
  },
  "reasoning.appended": {
    ingest: false,
    institutionalFact: null,
    updatesProjection: false,
    mayAdvanceState: false,
    correlationFields: ["turnId", "stepIndex"],
  },
  "reasoning.completed": {
    ingest: true,
    institutionalFact: null,
    updatesProjection: false,
    mayAdvanceState: false,
    correlationFields: ["turnId", "stepIndex"],
  },
  // The structured deliverable, when the Skill declared an output schema.
  "result.completed": {
    ingest: true,
    institutionalFact: "result_produced",
    updatesProjection: true,
    mayAdvanceState: true,
    correlationFields: ["turnId", "stepIndex"],
  },

  // — Memory. The institution altering what it knows is auditable. —

  "compaction.requested": {
    ingest: true,
    institutionalFact: null,
    updatesProjection: false,
    mayAdvanceState: false,
    correlationFields: ["sessionId", "turnId"],
  },
  // After this point earlier context is gone. Admitting it is what lets the
  // institution answer, later, what it knew and when it stopped knowing it.
  "compaction.completed": {
    ingest: true,
    institutionalFact: "context_compacted",
    updatesProjection: false,
    mayAdvanceState: false,
    correlationFields: ["sessionId", "turnId"],
  },
};

/** Event types that may be admitted as acts. */
export const ADMITTED_EVENT_TYPES = EVE_STREAM_EVENT_TYPES
  .filter(type => EVENT_POLICY[type].institutionalFact !== null);

/** Event types that may advance the pinned Skill's state machine. */
export const STATE_ADVANCING_EVENT_TYPES = EVE_STREAM_EVENT_TYPES
  .filter(type => EVENT_POLICY[type].mayAdvanceState);

/**
 * Where the reducer's current act type differs from the target.
 *
 * Marco 3 converges these; until then the list is the honest record of what the
 * ledger says versus what it should say.
 */
export const ACT_TYPE_DIVERGENCES = EVE_STREAM_EVENT_TYPES
  .filter(type => EVENT_POLICY[type].emittedToday !== undefined)
  .map(type => ({
    eventType: type,
    emittedToday: EVENT_POLICY[type].emittedToday,
    target: EVENT_POLICY[type].institutionalFact,
  }));
