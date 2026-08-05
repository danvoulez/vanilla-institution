import { processIdParamsSchema } from "~~/server/schemas/processes";
import { listActsForProcess } from "~~/server/utils/act-admission";
import { getProcessForUser } from "~~/server/utils/process-intake";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const { id } = await getValidatedRouterParams(event, processIdParamsSchema.parse);
  const process = await getProcessForUser(userId, id);
  if (!process) {
    throw createError({ statusCode: 404, statusMessage: "Process not found" });
  }
  const acts = await listActsForProcess(id);
  return { acts };
});
