import { and, eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { admitAct } from "~~/server/utils/act-admission";
import { createCard } from "~~/server/utils/process-projection";
import { createEmployeeRun, completeEmployeeRunForSession } from "~~/server/utils/employee-runs";
import {
  findProcessBySessionId,
  getProcessById,
  updateProcessById,
} from "~~/server/utils/process-intake";
import { parseProcessSkillSafe } from "~~/server/utils/process-skill-parser";
import { isEventAccepted, getTransitionTarget } from "~~/server/utils/process-skill-validator";
import type { ParsedProcessSkill, ProcessState } from "~~/shared/schemas/process-skill";
import type { ProcessRecord, ProcessStatus } from "~~/shared/types/process";

export interface IngestedEvent {
  sessionId: string;
  eventType: string;
  turnId?: string;
  sequence?: number;
  stepIndex?: number;
  callId?: string;
  childSessionId?: string;
  subagentName?: string;
  toolName?: string;
  message?: string;
  output?: string;
  status?: string;
  error?: { code?: string; message?: string };
  wait?: string;
  userId?: string;
  processId?: string;
  eventName?: string;
  raw: unknown;
}

/**
 * Identity of one durable Eve event, for deduplication.
 *
 * Every field that distinguishes two genuinely different events must appear, and
 * empty segments must be preserved rather than dropped — collapsing them would
 * let `a::b` and `:a:b` produce the same key. The process id is part of the
 * identity because the same event name is legitimately submitted against many
 * processes, and a state machine may revisit a state (rejected → reworked →
 * resubmitted), so it also carries the turn/sequence coordinates that separate
 * one occurrence from the next.
 */
function deriveEventKey(event: IngestedEvent, processId: string | null): string {
  return [
    processId ?? "",
    event.eventType,
    event.eventName ?? "",
    event.callId ?? "",
    event.turnId ?? "",
    event.sequence?.toString() ?? "",
    event.stepIndex?.toString() ?? "",
  ].join(":");
}

/**
 * Atomically claim an event for processing. Returns false when another delivery
 * already claimed it — the unique index on (session_id, event_key) is what makes
 * this exactly-once rather than a racy check-then-insert.
 */
async function claimEvent(event: IngestedEvent, eventKey: string, processId: string | null): Promise<string | null> {
  const id = crypto.randomUUID();
  const inserted = await db.insert(schema.processEvents)
    .values({
      id,
      sessionId: event.sessionId,
      eventType: event.eventType,
      eventKey,
      processId,
    })
    .onConflictDoNothing()
    .returning({ id: schema.processEvents.id });

  return inserted.length > 0 ? id : null;
}

async function releaseClaim(claimId: string): Promise<void> {
  await db.delete(schema.processEvents).where(eq(schema.processEvents.id, claimId));
}

export async function isEventIngested(sessionId: string, eventKey: string): Promise<boolean> {
  const [existing] = await db.select({ id: schema.processEvents.id })
    .from(schema.processEvents)
    .where(and(
      eq(schema.processEvents.sessionId, sessionId),
      eq(schema.processEvents.eventKey, eventKey),
    ))
    .limit(1);
  return !!existing;
}

export interface ReducerResult {
  ingested: boolean;
  processId: string | null;
  actId: string | null;
  action: string;
  stateTransition?: { from: string; to: string };
}

function loadPinnedSkill(process: ProcessRecord): ParsedProcessSkill | null {
  if (!process.skillSnapshot) return null;
  const parsed = parseProcessSkillSafe(process.skillSnapshot);
  return parsed.success ? parsed.skill : null;
}

function getState(skill: ParsedProcessSkill | null, stateId: string | null | undefined): ProcessState | undefined {
  if (!skill || !stateId) return undefined;
  return skill.frontmatter.institution.states.find(s => s.id === stateId);
}

/**
 * How a terminal state closes the process. The Skill declares this explicitly via
 * `disposition`; the id-based fallback keeps older contracts working, but a Skill
 * whose terminal state is named something else (`aborted`, `abandoned`) should
 * declare it rather than rely on the guess.
 */
function dispositionFor(state: ProcessState): ProcessStatus {
  if (state.disposition) return state.disposition;
  if (/^(cancelled|canceled|abandoned|aborted)$/.test(state.id)) return "cancelled";
  if (/^(failed|failure)$/.test(state.id)) return "failed";
  return "completed";
}

export async function reduceEvent(event: IngestedEvent): Promise<ReducerResult> {
  // Resolve the process before anything else: the dedup key depends on it, and
  // the hook only knows the session the event came from.
  const process = event.processId
    ? await getProcessById(event.processId)
    : await findProcessBySessionId(event.sessionId);
  const processId = process?.id ?? event.processId ?? null;

  const eventKey = deriveEventKey(event, processId);
  const claimId = await claimEvent(event, eventKey, processId);
  if (!claimId) {
    return { ingested: false, processId, actId: null, action: "duplicate" };
  }

  try {
    return await applyEvent(event, process, processId);
  }
  catch (error) {
    // The claim is only valid if the work behind it succeeded. Releasing it lets
    // a retry re-process the event instead of losing it permanently.
    await releaseClaim(claimId).catch(() => undefined);
    throw error;
  }
}

async function applyEvent(
  event: IngestedEvent,
  process: ProcessRecord | undefined,
  processId: string | null,
): Promise<ReducerResult> {
  if (!processId || !process) {
    return { ingested: true, processId, actId: null, action: "no_process" };
  }

  const skill = loadPinnedSkill(process);
  const currentState = getState(skill, process.currentState);

  let actId: string | null = null;
  let action = "observed";

  // If process has a pinned Skill with state machine, validate process events against it
  if (skill && currentState && event.eventName) {
    if (!isEventAccepted(currentState, event.eventName)) {
      // Event not accepted in current state — record but reject transition
      const act = await admitAct({
        processId,
        type: "event_rejected",
        actorType: "system",
        actorId: "reducer",
        sourceSessionId: event.sessionId,
        payload: {
          eventName: event.eventName,
          currentState: currentState.id,
          reason: "Event not accepted in current state",
        },
      });
      return { ingested: true, processId, actId: act.id, action: "event_rejected" };
    }

    const targetState = getTransitionTarget(currentState, event.eventName);
    if (targetState) {
      // Valid transition — admit act and move state
      const act = await admitAct({
        processId,
        type: "state_transition",
        actorType: "system",
        actorId: "reducer",
        sourceSessionId: event.sessionId,
        payload: {
          eventName: event.eventName,
          from: currentState.id,
          to: targetState,
        },
      });
      actId = act.id;
      action = "state_transition";

      const targetStateObj = skill.frontmatter.institution.states.find(s => s.id === targetState);

      if (targetStateObj?.terminal) {
        const status = dispositionFor(targetStateObj);
        await updateProcessById(processId, { currentState: targetState, status, closedAt: Date.now() });
        action = `process_${status}`;
      }
      else {
        await updateProcessById(processId, { currentState: targetState });

        // The Skill declares the card each state should present. Projecting it
        // here is what makes `card:` in process.yaml mean something at runtime.
        if (targetStateObj?.card) {
          await createCard({
            processId,
            title: targetStateObj.card.title,
            kind: "state",
            responsibleRole: targetStateObj.owner ?? null,
            skillRef: process.skillRef ?? undefined,
            nextAction: targetStateObj.card.objective ?? null,
            latestActId: act.id,
          }).catch(() => undefined);
        }
      }

      return {
        ingested: true,
        processId,
        actId,
        action,
        stateTransition: { from: currentState.id, to: targetState },
      };
    }

    // Accepted but with no declared transition: recorded, state unchanged.
    const act = await admitAct({
      processId,
      type: "event_recorded",
      actorType: "system",
      actorId: "reducer",
      sourceSessionId: event.sessionId,
      payload: { eventName: event.eventName, currentState: currentState.id },
    });
    return { ingested: true, processId, actId: act.id, action: "event_recorded" };
  }

  // Fall through to event-type-based handling (exploratory processes or raw Eve events)
  switch (event.eventType) {
    case "message.received": {
      if (event.message) {
        const act = await admitAct({
          processId,
          type: "message_received",
          actorType: "human",
          actorId: event.userId ?? process.userId,
          sourceSessionId: event.sessionId,
          payload: { message: event.message, turnId: event.turnId, sequence: event.sequence },
        });
        actId = act.id;
        action = "act_admitted";
      }
      break;
    }

    case "subagent.called": {
      const role = event.subagentName ?? event.toolName ?? "operator";
      const act = await admitAct({
        processId,
        type: "employee_assigned",
        actorType: "institution",
        actorId: "system",
        actorRole: role,
        sourceSessionId: event.sessionId,
        payload: {
          callId: event.callId,
          childSessionId: event.childSessionId,
          subagentName: event.subagentName,
          toolName: event.toolName,
          turnId: event.turnId,
        },
      });
      actId = act.id;
      action = "employee_assigned";

      // Recording the child session is what lets later subagent events resolve
      // back to this process — the child turn has its own session id.
      await createEmployeeRun({
        processId,
        childSessionId: event.childSessionId,
        subagentId: event.subagentName,
        role,
        task: `Delegated via ${event.toolName ?? "subagent"}`,
      }, { admitAssignmentAct: false }).catch(() => undefined);

      await createCard({
        processId,
        title: `Work: ${role}`,
        kind: "delegation",
        responsibleRole: role,
        nextAction: "Awaiting employee output",
        latestActId: act.id,
      }).catch(() => undefined);
      break;
    }

    case "action.result": {
      const act = await admitAct({
        processId,
        type: "capability_result",
        actorType: "employee",
        actorId: "operator",
        sourceSessionId: event.sessionId,
        payload: {
          toolName: event.toolName,
          status: event.status,
          turnId: event.turnId,
          sequence: event.sequence,
          stepIndex: event.stepIndex,
          error: event.error,
        },
      });
      actId = act.id;
      action = "capability_recorded";
      break;
    }

    case "input.requested": {
      const act = await admitAct({
        processId,
        type: "checkpoint_pending",
        actorType: "institution",
        actorId: "system",
        sourceSessionId: event.sessionId,
        payload: {
          turnId: event.turnId,
          sequence: event.sequence,
          stepIndex: event.stepIndex,
        },
      });
      actId = act.id;
      action = "waiting_for_human";
      await updateProcessById(processId, { status: "waiting" });
      break;
    }

    case "subagent.completed": {
      const role = event.subagentName ?? "operator";
      const act = await admitAct({
        processId,
        type: "employee_completed",
        actorType: "employee",
        actorId: role,
        actorRole: role,
        sourceSessionId: event.sessionId,
        payload: {
          callId: event.callId,
          output: event.output,
        },
      });
      actId = act.id;
      action = "employee_completed";

      await completeEmployeeRunForSession(
        event.childSessionId ?? event.sessionId,
        event.output ?? null,
      ).catch(() => undefined);
      break;
    }

    case "turn.failed":
    case "session.failed": {
      const act = await admitAct({
        processId,
        type: "failure",
        actorType: "system",
        actorId: "system",
        sourceSessionId: event.sessionId,
        payload: {
          eventType: event.eventType,
          error: event.error,
        },
      });
      actId = act.id;
      action = "failure_recorded";
      break;
    }

    case "session.waiting": {
      const act = await admitAct({
        processId,
        type: "session_waiting",
        actorType: "system",
        actorId: "system",
        sourceSessionId: event.sessionId,
        payload: { wait: event.wait },
      });
      actId = act.id;
      action = "session_parked";
      await updateProcessById(processId, { status: "waiting" });
      break;
    }

    case "session.completed": {
      if (process.status === "open" || process.status === "waiting") {
        const act = await admitAct({
          processId,
          type: "process_closure_proposed",
          actorType: "system",
          actorId: "system",
          sourceSessionId: event.sessionId,
          payload: { reason: "session.completed" },
        });
        actId = act.id;
        action = "closure_proposed";
      }
      break;
    }

    default:
      action = "ignored";
  }

  return { ingested: true, processId, actId, action };
}
