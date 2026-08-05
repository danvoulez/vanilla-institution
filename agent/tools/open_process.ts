import { defineTool } from "eve/tools";
import { z } from "zod";
import { createProcessRemote } from "../lib/process-internal.js";

export default defineTool({
  description:
    "Open a new institutional process for a stated problem or need. " +
    "A process is the durable institutional record of work on one problem. " +
    "It may be exploratory (no adequate Skill exists yet) or typed (pins an existing Skill). " +
    "Returns the process id, which is used in all subsequent act, checkpoint, and card operations. " +
    "Always pass the session id given in your session context — it is how the process driver " +
    "attributes later events in this conversation to this process.",
  inputSchema: z.object({
    userId: z.string().min(1).describe("The authenticated user id who owns this process"),
    problem: z.string().min(1).max(2000).describe("The problem or need that begins this process"),
    mode: z.enum(["exploratory", "typed"]).default("exploratory")
      .describe("exploratory = no adequate Skill exists; typed = pins an existing Skill"),
    skillRef: z.string().optional().describe("Skill reference (required for typed processes)"),
    skillVersion: z.string().optional().describe("Pinned Skill version"),
    threadId: z.string().uuid().optional().describe("Associated chat thread id, if any"),
    sessionId: z.string().optional().describe(
      "The Eve session id from your session context. Required for the process driver to " +
      "correlate this conversation's events with this process.",
    ),
  }),
  async execute({ userId, problem, mode, skillRef, skillVersion, threadId, sessionId }) {
    const { process } = await createProcessRemote({
      userId,
      problem,
      mode,
      skillRef,
      skillVersion,
      threadId,
      rootSessionId: sessionId,
    });

    return {
      processId: process.id,
      mode: process.mode,
      status: process.status,
      currentState: process.currentState,
      openedAt: process.openedAt,
      sessionLinked: Boolean(process.rootSessionId),
    };
  },
});
