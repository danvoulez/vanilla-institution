import { createActBodySchema } from "~~/server/schemas/process-acts";
import { admitAct } from "~~/server/utils/act-admission";
import { updateProcessProjection } from "~~/server/utils/process-projection";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const body = await readValidatedBody(event, createActBodySchema.parse);
  const act = await admitAct({ ...body, actorId: body.actorId === "me" ? userId : body.actorId });
  await updateProcessProjection(body.processId, act.id);
  setResponseStatus(event, 201);
  return { act };
});
