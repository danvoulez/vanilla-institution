import { checkpointBodySchema } from "~~/server/schemas/process-acts";
import { recordCheckpoint } from "~~/server/utils/checkpoint";
import { assertProcessOwnedBy } from "~~/server/utils/process-intake";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const body = await readValidatedBody(event, checkpointBodySchema.parse);
  await assertProcessOwnedBy(userId, body.processId);

  const act = await recordCheckpoint({
    ...body,
    responsibleId: body.responsibleId === "me" ? userId : body.responsibleId,
  });
  setResponseStatus(event, 201);
  return { act };
});
