import { processIdParamsSchema } from "~~/server/schemas/processes";
import { getProcessForUser } from "~~/server/utils/process-intake";
import { listActsForProcess } from "~~/server/utils/act-admission";
import { listCardsForProcess } from "~~/server/utils/process-projection";
import { listEmployeeRunsForProcess } from "~~/server/utils/employee-runs";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const { id } = await getValidatedRouterParams(event, processIdParamsSchema.parse);
  const process = await getProcessForUser(userId, id);
  if (!process) {
    throw createError({ statusCode: 404, statusMessage: "Process not found" });
  }

  const [acts, cards, employeeRuns] = await Promise.all([
    listActsForProcess(id),
    listCardsForProcess(id),
    listEmployeeRunsForProcess(id),
  ]);

  return { process, acts, cards, employeeRuns };
});
