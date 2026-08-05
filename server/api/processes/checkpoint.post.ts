import { checkpointBodySchema } from "~~/server/schemas/process-acts";
import { recordCheckpoint } from "~~/server/utils/checkpoint";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const body = await readValidatedBody(event, checkpointBodySchema.parse);
  const act = await recordCheckpoint({ ...body, responsibleId: body.responsibleId === "me" ? userId : body.responsibleId });
  setResponseStatus(event, 201);
  return { act };
});
