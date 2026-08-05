import { createCardBodySchema } from "~~/server/schemas/cards";
import { assertProcessOwnedBy } from "~~/server/utils/process-intake";
import { createCard } from "~~/server/utils/process-projection";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const body = await readValidatedBody(event, createCardBodySchema.parse);
  await assertProcessOwnedBy(userId, body.processId);

  const card = await createCard(body);
  setResponseStatus(event, 201);
  return { card };
});
