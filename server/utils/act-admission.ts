import { asc, desc, eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import type {
  ProcessAct,
  ProcessActCreateInput,
} from "#shared/types/process-act";

interface HashedActEnvelope {
  id: string;
  processId: string;
  type: string;
  actorType: string;
  actorId: string;
  actorRole: string | null;
  payload: string;
}

// The chain must cover everything that gives an act its meaning. Hashing the
// payload alone would let an act's type or actor be rewritten without breaking
// the chain, which defeats the point of an append-only ledger.
async function computeHash(act: HashedActEnvelope, previousHash: string | null): Promise<string> {
  const data = JSON.stringify([
    previousHash ?? "",
    act.id,
    act.processId,
    act.type,
    act.actorType,
    act.actorId,
    act.actorRole ?? "",
    act.payload,
  ]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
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

// `admittedAt` is a millisecond timestamp, so two acts admitted in the same
// millisecond would tie. `id` is the deterministic tiebreaker, and the same
// ordering is used when reading the chain back and when linking a new act to
// its predecessor — otherwise the chain could be written in one order and
// verified in another.
export async function listActsForProcess(processId: string): Promise<ProcessAct[]> {
  const rows = await db.select()
    .from(schema.processActs)
    .where(eq(schema.processActs.processId, processId))
    .orderBy(asc(schema.processActs.admittedAt), asc(schema.processActs.id));

  return rows.map(rowToAct);
}

export async function getLatestActHash(processId: string): Promise<string | null> {
  const [latest] = await db.select({ hash: schema.processActs.hash })
    .from(schema.processActs)
    .where(eq(schema.processActs.processId, processId))
    .orderBy(desc(schema.processActs.admittedAt), desc(schema.processActs.id))
    .limit(1);

  return latest?.hash ?? null;
}

export async function admitAct(input: ProcessActCreateInput): Promise<ProcessAct> {
  const id = crypto.randomUUID();
  const previousHash = await getLatestActHash(input.processId);
  const hash = await computeHash({
    id,
    processId: input.processId,
    type: input.type,
    actorType: input.actorType,
    actorId: input.actorId,
    actorRole: input.actorRole ?? null,
    payload: JSON.stringify(input.payload ?? {}),
  }, previousHash);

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
