import { defineTool } from "eve/tools";
import { z } from "zod";
import { recordCheckpointRemote } from "../lib/process-internal.js";

export default defineTool({
  description:
    "Record a checkpoint attestation — a handoff or decision point in a process. " +
    "Records the responsible, role, input/output digests, decision (submitted/accepted/returned/rejected/escalated), " +
    "and optional next responsible. This is an attributable attestation, not a cryptographic signature. " +
    "The checkpoint is admitted as an append-only act and updates the associated card.",
  inputSchema: z.object({
    processId: z.string().uuid().describe("The process this checkpoint belongs to"),
    cardId: z.string().uuid().describe("The card this checkpoint updates"),
    responsibleId: z.string().min(1).describe("Identifier of the current responsible"),
    role: z.string().min(1).describe("Role of the responsible (e.g. 'operator', 'reviewer')"),
    decision: z.enum(["submitted", "accepted", "returned", "rejected", "escalated"])
      .describe("The checkpoint decision"),
    actorType: z.enum(["human", "employee", "institution", "system"]).default("employee")
      .describe(
        "Who judged. Use 'human' only when a person made the decision; use 'employee' when a "
        + "reviewer subagent did.",
      ),
    inputDigest: z.string().optional().describe("Short digest or summary of the input received"),
    outputDigest: z.string().optional().describe("Short digest or summary of the output produced"),
    nextResponsibleId: z.string().optional().describe("Identifier of the next responsible (for handoffs)"),
    nextRole: z.string().optional().describe("Role of the next responsible"),
  }),
  async execute({ processId, cardId, responsibleId, role, decision, actorType, inputDigest, outputDigest, nextResponsibleId, nextRole }) {
    const { act } = await recordCheckpointRemote({
      processId,
      cardId,
      responsibleId,
      role,
      decision,
      actorType,
      inputDigest,
      outputDigest,
      nextResponsibleId,
      nextRole,
    });

    return {
      actId: act.id,
      hash: act.hash,
      decision,
      admittedAt: act.admittedAt,
    };
  },
});
