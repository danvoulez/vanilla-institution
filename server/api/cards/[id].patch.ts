import { cardIdParamsSchema, patchCardBodySchema } from "~~/server/schemas/cards";
import { getCardForUser, updateCard } from "~~/server/utils/process-projection";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const { id } = await getValidatedRouterParams(event, cardIdParamsSchema.parse);
  const body = await readValidatedBody(event, patchCardBodySchema.parse);

  // Cards belong to a process, and the process belongs to a user. Resolve through
  // that ownership rather than trusting the card id.
  const existing = await getCardForUser(userId, id);
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: "Card not found" });
  }

  const card = await updateCard(id, body);
  if (!card) {
    throw createError({ statusCode: 404, statusMessage: "Card not found" });
  }
  return { card };
});
