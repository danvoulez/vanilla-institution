import { listProcessesForUser } from "~~/server/utils/process-intake";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const processes = await listProcessesForUser(userId);
  return { processes };
});
