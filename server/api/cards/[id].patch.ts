import { cardIdParamsSchema, patchCardBodySchema } from "~~/server/schemas/cards";
import { updateCard } from "~~/server/utils/process-projection";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const { id } = await getValidatedRouterParams(event, cardIdParamsSchema.parse);
  const body = await readValidatedBody(event, patchCardBodySchema.parse);
  const card = await updateCard(id, body);
  if (!card) {
    throw createError({ statusCode: 404, statusMessage: "Card not found" });
  }
  return { card };
});
