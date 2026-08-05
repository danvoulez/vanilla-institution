import { processIdParamsSchema, patchProcessBodySchema } from "~~/server/schemas/processes";
import { updateProcess } from "~~/server/utils/process-intake";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const { id } = await getValidatedRouterParams(event, processIdParamsSchema.parse);
  const body = await readValidatedBody(event, patchProcessBodySchema.parse);
  const process = await updateProcess(userId, id, body);
  if (!process) {
    throw createError({ statusCode: 404, statusMessage: "Process not found" });
  }
  return { process };
});
