import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { admitAct } from "~~/server/utils/act-admission";
import type {
  EmployeeRun,
  EmployeeRunCreateInput,
  EmployeeRunPatch,
} from "#shared/types/employee-run";

function rowToRun(row: typeof schema.employeeRuns.$inferSelect): EmployeeRun {
  return {
    id: row.id,
    processId: row.processId,
    childSessionId: row.childSessionId,
    subagentId: row.subagentId,
    role: row.role,
    responsibleId: row.responsibleId,
    task: row.task,
    status: row.status as EmployeeRun["status"],
    result: row.result,
    startedAt: row.startedAt.getTime(),
    completedAt: row.completedAt?.getTime() ?? null,
    createdAt: row.createdAt.getTime(),
  };
}

export async function listEmployeeRunsForProcess(processId: string): Promise<EmployeeRun[]> {
  const rows = await db.select()
    .from(schema.employeeRuns)
    .where(eq(schema.employeeRuns.processId, processId))
    .orderBy(desc(schema.employeeRuns.createdAt));

  return rows.map(rowToRun);
}

export async function createEmployeeRun(input: EmployeeRunCreateInput): Promise<EmployeeRun> {
  const id = crypto.randomUUID();
  await db.insert(schema.employeeRuns).values({
    id,
    processId: input.processId,
    childSessionId: input.childSessionId ?? null,
    subagentId: input.subagentId ?? null,
    role: input.role,
    responsibleId: input.responsibleId ?? null,
    task: input.task,
    status: "pending",
  });

  await admitAct({
    processId: input.processId,
    type: "employee_assigned",
    actorType: "institution",
    actorId: "system",
    payload: { runId: id, role: input.role, task: input.task },
  });

  const [row] = await db.select()
    .from(schema.employeeRuns)
    .where(eq(schema.employeeRuns.id, id))
    .limit(1);

  if (!row) {
    throw createError({ statusCode: 500, statusMessage: "Failed to create employee run" });
  }

  return rowToRun(row);
}

export async function updateEmployeeRun(runId: string, patch: EmployeeRunPatch): Promise<EmployeeRun | undefined> {
  await db.update(schema.employeeRuns)
    .set({
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.result !== undefined ? { result: patch.result } : {}),
      ...(patch.completedAt !== undefined ? { completedAt: new Date(patch.completedAt) } : {}),
      ...(patch.childSessionId !== undefined ? { childSessionId: patch.childSessionId } : {}),
    })
    .where(eq(schema.employeeRuns.id, runId));

  const [row] = await db.select()
    .from(schema.employeeRuns)
    .where(eq(schema.employeeRuns.id, runId))
    .limit(1);

  return row ? rowToRun(row) : undefined;
}
