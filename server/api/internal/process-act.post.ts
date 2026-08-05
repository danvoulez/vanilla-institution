import { requireInternalRequest } from "~~/server/utils/internal-api";
import { admitAct } from "~~/server/utils/act-admission";
import { updateProcessProjection } from "~~/server/utils/process-projection";
import { z } from "zod";

const bodySchema = z.object({
  processId: z.string().trim().uuid(),
  type: z.string().trim().min(1).max(100),
  actorType: z.enum(["human", "employee", "institution", "system"]),
  actorId: z.string().trim().min(1),
  actorRole: z.string().trim().optional(),
  sourceSessionId: z.string().trim().optional(),
  sourceEventId: z.string().trim().optional(),
  payload: z.unknown().optional(),
});

export default defineEventHandler(async (event) => {
  requireInternalRequest(event);
  const body = await readValidatedBody(event, bodySchema.parse);
  const act = await admitAct(body);
  await updateProcessProjection(body.processId, act.id);
  setResponseStatus(event, 201);
  return { act };
});
