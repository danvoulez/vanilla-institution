import { defineTool } from "eve/tools";
import { z } from "zod";
import { emitProcessEventRemote } from "../lib/process-internal.js";

export default defineTool({
  description:
    "Submit a process event to the deterministic reducer. " +
    "The reducer validates the event against the current state's accepted events in the pinned Skill. " +
    "If accepted, the reducer applies the transition, admits a state_transition act, and moves the process state. " +
    "If rejected, the event is recorded but the state does not change. " +
    "The LLM proposes events; the reducer decides transitions.",
  inputSchema: z.object({
    processId: z.string().uuid().describe("The process instance id"),
    eventName: z.string().min(1).describe(
      "The event name — must be one of the current state's accepted events in the pinned Skill. " +
      "Examples: request.clarified, work.submitted, review.accepted, review.rejected, process.cancelled",
    ),
    sessionId: z.string().optional().describe("The Eve session id from your session context"),
  }),
  async execute({ processId, eventName, sessionId }) {
    const result = await emitProcessEventRemote(processId, eventName, sessionId);

    if (result.action === "event_rejected") {
      return {
        accepted: false,
        action: result.action,
        message: `Event "${eventName}" was rejected — not accepted in the current state. `
          + "Query the process to see which state it is in and which events that state accepts.",
      };
    }

    if (result.action === "no_process") {
      return {
        accepted: false,
        action: result.action,
        message: `No process found for id "${processId}".`,
      };
    }

    return {
      accepted: result.ingested,
      action: result.action,
      actId: result.actId,
      stateTransition: result.stateTransition,
      message: result.stateTransition
        ? `State transitioned: ${result.stateTransition.from} → ${result.stateTransition.to}`
        : `Event "${eventName}" recorded.`,
    };
  },
});
