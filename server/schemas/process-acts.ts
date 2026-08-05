import { z } from "zod";

export const actIdParamsSchema = z.object({
  id: z.string().trim().uuid("Act id must be a UUID"),
});

export const createActBodySchema = z.object({
  processId: z.string().trim().uuid(),
  type: z.string().trim().min(1).max(100),
  actorType: z.enum(["human", "employee", "institution", "system"]),
  actorId: z.string().trim().min(1),
  actorRole: z.string().trim().optional(),
  sourceSessionId: z.string().trim().optional(),
  sourceEventId: z.string().trim().optional(),
  payload: z.unknown().optional(),
});

export const checkpointBodySchema = z.object({
  processId: z.string().trim().uuid(),
  cardId: z.string().trim().uuid(),
  responsibleId: z.string().trim().min(1),
  role: z.string().trim().min(1),
  decision: z.enum(["submitted", "accepted", "returned", "rejected", "escalated"]),
  actorType: z.enum(["human", "employee", "institution", "system"]).optional(),
  inputDigest: z.string().trim().optional(),
  outputDigest: z.string().trim().optional(),
  nextResponsibleId: z.string().trim().optional(),
  nextRole: z.string().trim().optional(),
});
