import { defineTool } from "eve/tools";
import { z } from "zod";
import { admitActRemote } from "../lib/process-internal.js";

export default defineTool({
  description:
    "Submit a proposed institutional act for admission into the append-only process history. " +
    "The act is validated, hash-chained to the previous act, and appended. " +
    "Use this to record findings, evidence, decisions, status changes, or any canonical institutional event.",
  inputSchema: z.object({
    processId: z.string().uuid().describe("The process this act belongs to"),
    type: z.string().min(1).max(100).describe("Act type (e.g. 'finding', 'evidence', 'decision', 'status_change', 'employee_assigned')"),
    actorType: z.enum(["human", "employee", "institution", "system"]).describe("Who is performing this act"),
    actorId: z.string().min(1).describe("Identifier of the actor (user id, employee role, or 'system')"),
    actorRole: z.string().optional().describe("Role of the actor (e.g. 'operator', 'reviewer', 'researcher')"),
    payload: z.unknown().optional().describe("Structured content of the act — finding text, evidence reference, decision details, etc."),
  }),
  async execute({ processId, type, actorType, actorId, actorRole, payload }) {
    const { act } = await admitActRemote({
      processId,
      type,
      actorType,
      actorId,
      actorRole,
      payload,
    });

    return {
      actId: act.id,
      hash: act.hash,
      previousActHash: act.previousActHash,
      admittedAt: act.admittedAt,
    };
  },
});
