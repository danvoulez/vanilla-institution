import { desc, eq } from "drizzle-orm";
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

export interface CreateEmployeeRunOptions {
  /**
   * Whether to admit an `employee_assigned` act. The process driver already
   * admits one from the Eve event, so it opts out to avoid a duplicate entry in
   * the append-only history.
   */
  admitAssignmentAct?: boolean;
}

export async function createEmployeeRun(
  input: EmployeeRunCreateInput,
  options: CreateEmployeeRunOptions = {},
): Promise<EmployeeRun> {
  const id = crypto.randomUUID();
  await db.insert(schema.employeeRuns).values({
    id,
    processId: input.processId,
    childSessionId: input.childSessionId ?? null,
    subagentId: input.subagentId ?? null,
    role: input.role,
    responsibleId: input.responsibleId ?? null,
    task: input.task,
    status: "running",
  });

  if (options.admitAssignmentAct !== false) {
    await admitAct({
      processId: input.processId,
      type: "employee_assigned",
      actorType: "institution",
      actorId: "system",
      actorRole: input.role,
      payload: { runId: id, role: input.role, task: input.task },
    });
  }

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

/**
 * Close the run a child Eve session was executing. Used by the process driver on
 * `subagent.completed`, where the run is known by its session rather than its id.
 */
export async function completeEmployeeRunForSession(
  childSessionId: string,
  result: string | null,
): Promise<EmployeeRun | undefined> {
  const [run] = await db.select({ id: schema.employeeRuns.id })
    .from(schema.employeeRuns)
    .where(eq(schema.employeeRuns.childSessionId, childSessionId))
    .orderBy(desc(schema.employeeRuns.createdAt))
    .limit(1);

  if (!run) return undefined;

  return updateEmployeeRun(run.id, {
    status: "completed",
    result,
    completedAt: Date.now(),
  });
}
