import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import type {
  ProcessCreateInput,
  ProcessPatch,
  ProcessRecord,
  ProcessSummary,
} from "#shared/types/process";

function rowToRecord(row: typeof schema.processes.$inferSelect): ProcessRecord {
  return {
    id: row.id,
    userId: row.userId,
    threadId: row.threadId,
    rootSessionId: row.rootSessionId,
    problem: row.problem,
    mode: row.mode as ProcessRecord["mode"],
    skillRef: row.skillRef,
    skillVersion: row.skillVersion,
    skillHash: row.skillHash,
    skillSnapshot: row.skillSnapshot,
    currentState: row.currentState,
    status: row.status as ProcessRecord["status"],
    openedAt: row.openedAt.getTime(),
    closedAt: row.closedAt?.getTime() ?? null,
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
  };
}

function rowToSummary(row: typeof schema.processes.$inferSelect): ProcessSummary {
  return {
    id: row.id,
    userId: row.userId,
    problem: row.problem,
    mode: row.mode as ProcessSummary["mode"],
    status: row.status as ProcessSummary["status"],
    skillRef: row.skillRef,
    skillHash: row.skillHash,
    currentState: row.currentState,
    openedAt: row.openedAt.getTime(),
    closedAt: row.closedAt?.getTime() ?? null,
    updatedAt: row.updatedAt.getTime(),
  };
}

export async function listProcessesForUser(userId: string): Promise<ProcessSummary[]> {
  const rows = await db.select()
    .from(schema.processes)
    .where(eq(schema.processes.userId, userId))
    .orderBy(desc(schema.processes.updatedAt))
    .limit(100);

  return rows.map(rowToSummary);
}

export async function getProcessForUser(userId: string, id: string): Promise<ProcessRecord | undefined> {
  const [row] = await db.select()
    .from(schema.processes)
    .where(and(
      eq(schema.processes.id, id),
      eq(schema.processes.userId, userId),
    ))
    .limit(1);

  return row ? rowToRecord(row) : undefined;
}

/**
 * Throw unless `userId` owns `processId`. Every write that takes a caller-supplied
 * process id must go through this — a process id is a bearer reference otherwise.
 */
export async function assertProcessOwnedBy(userId: string, processId: string): Promise<ProcessRecord> {
  const process = await getProcessForUser(userId, processId);
  if (!process) {
    throw createError({ statusCode: 404, statusMessage: "Process not found" });
  }
  return process;
}

/**
 * Resolve the process an Eve session is working on. The process driver receives
 * events carrying only a session id, so this is what correlates a durable Eve
 * event back to the process it belongs to.
 */
export async function findProcessBySessionId(sessionId: string): Promise<ProcessRecord | undefined> {
  const [row] = await db.select()
    .from(schema.processes)
    .where(eq(schema.processes.rootSessionId, sessionId))
    .orderBy(desc(schema.processes.openedAt))
    .limit(1);

  if (row) return rowToRecord(row);

  // Subagent events arrive on a child session id. Employee runs record the
  // child session, so a delegated turn still resolves to its parent process.
  const [run] = await db.select({ processId: schema.employeeRuns.processId })
    .from(schema.employeeRuns)
    .where(eq(schema.employeeRuns.childSessionId, sessionId))
    .orderBy(desc(schema.employeeRuns.createdAt))
    .limit(1);

  return run ? getProcessById(run.processId) : undefined;
}

export async function getProcessById(id: string): Promise<ProcessRecord | undefined> {
  const [row] = await db.select()
    .from(schema.processes)
    .where(eq(schema.processes.id, id))
    .limit(1);

  return row ? rowToRecord(row) : undefined;
}

export async function updateProcessById(id: string, patch: ProcessPatch): Promise<ProcessRecord | undefined> {
  await db.update(schema.processes)
    .set({
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.rootSessionId !== undefined ? { rootSessionId: patch.rootSessionId } : {}),
      ...(patch.skillRef !== undefined ? { skillRef: patch.skillRef } : {}),
      ...(patch.skillVersion !== undefined ? { skillVersion: patch.skillVersion } : {}),
      ...(patch.skillHash !== undefined ? { skillHash: patch.skillHash } : {}),
      ...(patch.skillSnapshot !== undefined ? { skillSnapshot: patch.skillSnapshot } : {}),
      ...(patch.currentState !== undefined ? { currentState: patch.currentState } : {}),
      ...(patch.closedAt !== undefined ? { closedAt: new Date(patch.closedAt) } : {}),
    })
    .where(eq(schema.processes.id, id));

  return getProcessById(id);
}

export async function createProcess(input: ProcessCreateInput): Promise<ProcessRecord> {
  const id = crypto.randomUUID();
  await db.insert(schema.processes).values({
    id,
    userId: input.userId,
    threadId: input.threadId ?? null,
    rootSessionId: input.rootSessionId ?? null,
    problem: input.problem,
    mode: input.mode,
    skillRef: input.skillRef ?? null,
    skillVersion: input.skillVersion ?? null,
    skillHash: input.skillHash ?? null,
    skillSnapshot: input.skillSnapshot ?? null,
    currentState: input.currentState ?? null,
    status: "open",
  });

  const created = await getProcessForUser(input.userId, id);
  if (!created) {
    throw createError({ statusCode: 500, statusMessage: "Failed to create process" });
  }

  return created;
}

export async function updateProcess(userId: string, id: string, patch: ProcessPatch): Promise<ProcessRecord | undefined> {
  const existing = await getProcessForUser(userId, id);
  if (!existing) return undefined;

  await db.update(schema.processes)
    .set({
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.rootSessionId !== undefined ? { rootSessionId: patch.rootSessionId } : {}),
      ...(patch.skillRef !== undefined ? { skillRef: patch.skillRef } : {}),
      ...(patch.skillVersion !== undefined ? { skillVersion: patch.skillVersion } : {}),
      ...(patch.skillHash !== undefined ? { skillHash: patch.skillHash } : {}),
      ...(patch.skillSnapshot !== undefined ? { skillSnapshot: patch.skillSnapshot } : {}),
      ...(patch.currentState !== undefined ? { currentState: patch.currentState } : {}),
      ...(patch.closedAt !== undefined ? { closedAt: new Date(patch.closedAt) } : {}),
    })
    .where(and(
      eq(schema.processes.id, id),
      eq(schema.processes.userId, userId),
    ));

  return getProcessForUser(userId, id);
}
