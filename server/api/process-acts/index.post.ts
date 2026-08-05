import { createActBodySchema } from "~~/server/schemas/process-acts";
import { admitAct } from "~~/server/utils/act-admission";
import { assertProcessOwnedBy } from "~~/server/utils/process-intake";
import { updateProcessProjection } from "~~/server/utils/process-projection";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const body = await readValidatedBody(event, createActBodySchema.parse);
  // The act history is the institution's canonical record. Without this check a
  // process id would be enough for any signed-in user to append to someone
  // else's hash chain.
  await assertProcessOwnedBy(userId, body.processId);

  const act = await admitAct({ ...body, actorId: body.actorId === "me" ? userId : body.actorId });
  await updateProcessProjection(body.processId, act.id);
  setResponseStatus(event, 201);
  return { act };
});
