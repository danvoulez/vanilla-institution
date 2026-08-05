import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import type {
  ProcessAct,
  ProcessActCreateInput,
} from "#shared/types/process-act";

async function computeHash(payload: string, previousHash: string | null): Promise<string> {
  const data = `${previousHash ?? ""}:${payload}`;
  const encoder = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(data));
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, "0"))
    .join("");
}

function rowToAct(row: typeof schema.processActs.$inferSelect): ProcessAct {
  return {
    id: row.id,
    processId: row.processId,
    sourceSessionId: row.sourceSessionId,
    sourceEventId: row.sourceEventId,
    type: row.type,
    actorType: row.actorType as ProcessAct["actorType"],
    actorId: row.actorId,
    actorRole: row.actorRole,
    payload: row.payload,
    previousActHash: row.previousActHash,
    hash: row.hash,
    admittedAt: row.admittedAt.getTime(),
    createdAt: row.createdAt.getTime(),
  };
}

export async function listActsForProcess(processId: string): Promise<ProcessAct[]> {
  const rows = await db.select()
    .from(schema.processActs)
    .where(eq(schema.processActs.processId, processId))
    .orderBy(asc(schema.processActs.admittedAt));

  return rows.map(rowToAct);
}

export async function getLatestActHash(processId: string): Promise<string | null> {
  const acts = await listActsForProcess(processId);
  return acts.at(-1)?.hash ?? null;
}

export async function admitAct(input: ProcessActCreateInput): Promise<ProcessAct> {
  const id = crypto.randomUUID();
  const payloadJson = JSON.stringify(input.payload ?? {});
  const previousHash = await getLatestActHash(input.processId);
  const hash = await computeHash(payloadJson, previousHash);

  await db.insert(schema.processActs).values({
    id,
    processId: input.processId,
    sourceSessionId: input.sourceSessionId ?? null,
    sourceEventId: input.sourceEventId ?? null,
    type: input.type,
    actorType: input.actorType,
    actorId: input.actorId,
    actorRole: input.actorRole ?? null,
    payload: input.payload ?? null,
    previousActHash: previousHash,
    hash,
  });

  const [row] = await db.select()
    .from(schema.processActs)
    .where(eq(schema.processActs.id, id))
    .limit(1);

  if (!row) {
    throw createError({ statusCode: 500, statusMessage: "Failed to admit act" });
  }

  return rowToAct(row);
}
