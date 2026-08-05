/**
 * Process driver.
 *
 * Forwards durable Eve events to the deterministic reducer so a process advances
 * whether or not the model remembers to advance it.
 *
 * Hooks never know a process id — they only know the session an event came from.
 * The reducer correlates a session to a process via `processes.root_session_id`
 * (set when `open_process` is called with the session id) and, for delegated
 * turns, via `employee_runs.child_session_id`. An event that resolves to no
 * process is recorded and ignored, which is the expected outcome for ordinary
 * chat that has not opened a process.
 */
import { defineHook } from "eve/hooks";
import type { HookContext } from "eve/hooks";
import { appOrigin, internalHeaders } from "../lib/internal-api.js";

interface EventPayload {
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
  raw: unknown;
}

async function ingest(payload: EventPayload): Promise<void> {
  const secret = process.env.INTERNAL_API_SECRET?.trim();
  if (!secret) {
    return;
  }

  try {
    const response = await fetch(`${appOrigin()}/api/internal/process-events`, {
      method: "POST",
      headers: internalHeaders(),
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      console.error(
        `[process-driver] ${payload.eventType} rejected: ${response.status} ${await response.text().catch(() => "")}`,
      );
    }
  }
  catch (error) {
    // Throwing here would fail the Eve turn. Log and swallow — a missed event
    // costs one act, not the turn the person is waiting on.
    console.error(`[process-driver] ${payload.eventType} ingest failed`, error);
  }
}

function userIdFromContext(ctx: HookContext): string | undefined {
  const principalId = ctx.session?.auth?.current?.principalId;
  if (!principalId || principalId.startsWith("eve:")) {
    return undefined;
  }
  return principalId;
}

export default defineHook({
  events: {
    "message.received": (event, ctx) => {
      const data = event.data as { message?: string; sequence?: number; turnId?: string };
      return ingest({
        sessionId: ctx.session.id,
        eventType: "message.received",
        message: data.message,
        sequence: data.sequence,
        turnId: data.turnId,
        userId: userIdFromContext(ctx),
        raw: event,
      });
    },

    "subagent.called": (event, ctx) => {
      const data = event.data as {
        callId?: string;
        childSessionId?: string;
        sessionId?: string;
        sequence?: number;
        name?: string;
        toolName?: string;
        turnId?: string;
        workflowId?: string;
      };
      return ingest({
        sessionId: ctx.session.id,
        eventType: "subagent.called",
        callId: data.callId,
        childSessionId: data.childSessionId,
        subagentName: data.name,
        toolName: data.toolName,
        sequence: data.sequence,
        turnId: data.turnId,
        userId: userIdFromContext(ctx),
        raw: event,
      });
    },

    "action.result": (event, ctx) => {
      const data = event.data as {
        sequence?: number;
        stepIndex?: number;
        status?: string;
        toolName?: string;
        turnId?: string;
        error?: { code?: string; message?: string };
      };
      return ingest({
        sessionId: ctx.session.id,
        eventType: "action.result",
        sequence: data.sequence,
        stepIndex: data.stepIndex,
        status: data.status,
        toolName: data.toolName,
        turnId: data.turnId,
        error: data.error,
        userId: userIdFromContext(ctx),
        raw: event,
      });
    },

    "input.requested": (event, ctx) => {
      const data = event.data as {
        sequence?: number;
        stepIndex?: number;
        turnId?: string;
      };
      return ingest({
        sessionId: ctx.session.id,
        eventType: "input.requested",
        sequence: data.sequence,
        stepIndex: data.stepIndex,
        turnId: data.turnId,
        userId: userIdFromContext(ctx),
        raw: event,
      });
    },

    "subagent.completed": (event, ctx) => {
      const data = event.data as {
        callId?: string;
        childSessionId?: string;
        output?: string;
        name?: string;
        subagentName?: string;
        turnId?: string;
      };
      return ingest({
        sessionId: ctx.session.id,
        eventType: "subagent.completed",
        callId: data.callId,
        childSessionId: data.childSessionId,
        output: data.output,
        subagentName: data.subagentName ?? data.name,
        turnId: data.turnId,
        userId: userIdFromContext(ctx),
        raw: event,
      });
    },

    "turn.failed": (event, ctx) => {
      const data = event.data as {
        code?: string;
        message?: string;
        sequence?: number;
        turnId?: string;
      };
      return ingest({
        sessionId: ctx.session.id,
        eventType: "turn.failed",
        error: { code: data.code, message: data.message },
        sequence: data.sequence,
        turnId: data.turnId,
        userId: userIdFromContext(ctx),
        raw: event,
      });
    },

    "session.failed": (event, ctx) => {
      const data = event.data as {
        code?: string;
        message?: string;
        sessionId?: string;
      };
      return ingest({
        sessionId: ctx.session.id,
        eventType: "session.failed",
        error: { code: data.code, message: data.message },
        userId: userIdFromContext(ctx),
        raw: event,
      });
    },

    "session.waiting": (event, ctx) => {
      const data = event.data as { wait?: string };
      return ingest({
        sessionId: ctx.session.id,
        eventType: "session.waiting",
        wait: data.wait,
        userId: userIdFromContext(ctx),
        raw: event,
      });
    },

    "session.completed": (_event, ctx) => {
      return ingest({
        sessionId: ctx.session.id,
        eventType: "session.completed",
        userId: userIdFromContext(ctx),
        raw: _event,
      });
    },
  },
});
