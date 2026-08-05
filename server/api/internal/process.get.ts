import { requireInternalRequest } from "~~/server/utils/internal-api";
import { getProcessForUser } from "~~/server/utils/process-intake";
import { listActsForProcess } from "~~/server/utils/act-admission";
import { listCardsForProcess } from "~~/server/utils/process-projection";
import { listEmployeeRunsForProcess } from "~~/server/utils/employee-runs";
import { z } from "zod";

const querySchema = z.object({
  userId: z.string().trim().min(1),
  processId: z.string().trim().uuid(),
});

export default defineEventHandler(async (event) => {
  requireInternalRequest(event);
  const query = await getValidatedQuery(event, querySchema.parse);
  const process = await getProcessForUser(query.userId, query.processId);
  if (!process) {
    throw createError({ statusCode: 404, statusMessage: "Process not found" });
  }

  const [acts, cards, employeeRuns] = await Promise.all([
    listActsForProcess(query.processId),
    listCardsForProcess(query.processId),
    listEmployeeRunsForProcess(query.processId),
  ]);

  return { process, acts, cards, employeeRuns };
});
