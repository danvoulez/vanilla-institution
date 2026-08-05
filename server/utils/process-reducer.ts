import { and, eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { admitAct } from "~~/server/utils/act-admission";
import { createCard } from "~~/server/utils/process-projection";
import { getProcessById, updateProcessById } from "~~/server/utils/process-intake";
import { parseProcessSkillSafe } from "~~/server/utils/process-skill-parser";
import { isEventAccepted, getTransitionTarget } from "~~/server/utils/process-skill-validator";
import type { ParsedProcessSkill, ProcessState } from "~~/shared/schemas/process-skill";
import type { ProcessRecord } from "~~/shared/types/process";

export interface IngestedEvent {
  sessionId: string;
  eventType: string;
  eventKey: string;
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

function deriveEventKey(event: IngestedEvent): string {
  const parts = [
    event.sessionId,
    event.eventType,
    event.eventName ?? "",
    event.callId ?? event.turnId ?? "",
    event.sequence?.toString() ?? event.stepIndex?.toString() ?? "",
  ].filter(Boolean);
  return parts.join(":");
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

export async function recordIngestedEvent(event: IngestedEvent, derivedKey: string, processId: string | null): Promise<void> {
  const id = crypto.randomUUID();
  await db.insert(schema.processEvents).values({
    id,
    sessionId: event.sessionId,
    eventType: event.eventType,
    eventKey: derivedKey,
    processId,
  });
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

function getState(skill: ParsedProcessSkill | null, stateId: string | null): ProcessState | undefined {
  if (!skill || !stateId) return undefined;
  return skill.frontmatter.institution.states.find(s => s.id === stateId);
}

export async function reduceEvent(event: IngestedEvent): Promise<ReducerResult> {
  const eventKey = deriveEventKey(event);

  if (await isEventIngested(event.sessionId, eventKey)) {
    return { ingested: false, processId: event.processId ?? null, actId: null, action: "duplicate" };
  }

  const process = event.processId ? await getProcessById(event.processId) : undefined;
  const processId = process?.id ?? event.processId ?? null;

  await recordIngestedEvent(event, eventKey, processId);

  if (!processId) {
    return { ingested: true, processId: null, actId: null, action: "no_process" };
  }

  const skill = process ? loadPinnedSkill(process) : null;
  const currentState = skill ? getState(skill, process?.currentState) : undefined;

  let actId: string | null = null;
  let action = "observed";
  let stateTransition: { from: string; to: string } | undefined;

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

      await updateProcessById(processId, { currentState: targetState });

      // Check if target is terminal
      const targetStateObj = skill.frontmatter.institution.states.find(s => s.id === targetState);
      if (targetStateObj?.terminal) {
        const status = targetState === "cancelled" ? "cancelled" : "completed";
        await updateProcessById(processId, { status, closedAt: Date.now() });
        action = `process_${status}`;
      }

      stateTransition = { from: currentState.id, to: targetState };
      return { ingested: true, processId, actId, action, stateTransition };
    }
  }

  // Fall through to event-type-based handling (exploratory processes or raw Eve events)
  switch (event.eventType) {
    case "message.received": {
      if (process && event.message) {
        const act = await admitAct({
          processId,
          type: "message_received",
          actorType: "human",
          actorId: event.userId ?? "user",
          sourceSessionId: event.sessionId,
          payload: { message: event.message, turnId: event.turnId, sequence: event.sequence },
        });
        actId = act.id;
        action = "act_admitted";
      }
      break;
    }

    case "subagent.called": {
      const act = await admitAct({
        processId,
        type: "employee_assigned",
        actorType: "institution",
        actorId: "system",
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

      await createCard({
        processId,
        title: `Work: ${event.subagentName ?? event.toolName ?? "delegated"}`,
        kind: "delegation",
        responsibleRole: event.subagentName ?? "operator",
        nextAction: "Awaiting employee output",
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
      break;
    }

    case "subagent.completed": {
      const act = await admitAct({
        processId,
        type: "employee_completed",
        actorType: "employee",
        actorId: event.subagentName ?? "operator",
        actorRole: event.subagentName ?? "operator",
        sourceSessionId: event.sessionId,
        payload: {
          callId: event.callId,
          output: event.output,
        },
      });
      actId = act.id;
      action = "employee_completed";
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
      break;
    }

    case "session.completed": {
      if (process && process.status === "open") {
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

  return { ingested: true, processId, actId, action, stateTransition };
}
