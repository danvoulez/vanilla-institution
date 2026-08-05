import { createProcessBodySchema } from "~~/server/schemas/processes";
import { createProcess } from "~~/server/utils/process-intake";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const body = await readValidatedBody(event, createProcessBodySchema.parse);
  const process = await createProcess({ userId, ...body });
  setResponseStatus(event, 201);
  return { process };
});
