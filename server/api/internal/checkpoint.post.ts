import { requireInternalRequest } from "~~/server/utils/internal-api";
import { recordCheckpoint } from "~~/server/utils/checkpoint";
import { z } from "zod";

const bodySchema = z.object({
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

export default defineEventHandler(async (event) => {
  requireInternalRequest(event);
  const body = await readValidatedBody(event, bodySchema.parse);
  const act = await recordCheckpoint(body);
  setResponseStatus(event, 201);
  return { act };
});
