import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import type {
  Card,
  CardCreateInput,
  CardPatch,
} from "#shared/types/card";

function rowToCard(row: typeof schema.cards.$inferSelect): Card {
  return {
    id: row.id,
    processId: row.processId,
    title: row.title,
    kind: row.kind,
    status: row.status as Card["status"],
    responsibleId: row.responsibleId,
    responsibleRole: row.responsibleRole,
    skillRef: row.skillRef,
    latestActId: row.latestActId,
    nextAction: row.nextAction,
    projection: row.projection,
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
  };
}

export async function listCardsForProcess(processId: string): Promise<Card[]> {
  const rows = await db.select()
    .from(schema.cards)
    .where(eq(schema.cards.processId, processId))
    .orderBy(desc(schema.cards.updatedAt));

  return rows.map(rowToCard);
}

export async function getCardById(cardId: string): Promise<Card | undefined> {
  const [row] = await db.select()
    .from(schema.cards)
    .where(eq(schema.cards.id, cardId))
    .limit(1);

  return row ? rowToCard(row) : undefined;
}

export async function getCardForUser(userId: string, cardId: string): Promise<Card | undefined> {
  const [row] = await db.select({
    card: schema.cards,
    process: schema.processes,
  })
    .from(schema.cards)
    .innerJoin(schema.processes, eq(schema.processes.id, schema.cards.processId))
    .where(and(
      eq(schema.cards.id, cardId),
      eq(schema.processes.userId, userId),
    ))
    .limit(1);

  return row?.card ? rowToCard(row.card) : undefined;
}

export async function createCard(input: CardCreateInput): Promise<Card> {
  const id = crypto.randomUUID();
  await db.insert(schema.cards).values({
    id,
    processId: input.processId,
    title: input.title,
    kind: input.kind,
    status: "open",
    responsibleId: input.responsibleId ?? null,
    responsibleRole: input.responsibleRole ?? null,
    skillRef: input.skillRef ?? null,
    latestActId: input.latestActId ?? null,
    nextAction: input.nextAction ?? null,
    projection: input.projection ?? null,
  });

  const [row] = await db.select()
    .from(schema.cards)
    .where(eq(schema.cards.id, id))
    .limit(1);

  if (!row) {
    throw createError({ statusCode: 500, statusMessage: "Failed to create card" });
  }

  return rowToCard(row);
}

export async function updateCard(cardId: string, patch: CardPatch): Promise<Card | undefined> {
  await db.update(schema.cards)
    .set({
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.responsibleId !== undefined ? { responsibleId: patch.responsibleId } : {}),
      ...(patch.responsibleRole !== undefined ? { responsibleRole: patch.responsibleRole } : {}),
      ...(patch.latestActId !== undefined ? { latestActId: patch.latestActId } : {}),
      ...(patch.nextAction !== undefined ? { nextAction: patch.nextAction } : {}),
      ...(patch.projection !== undefined ? { projection: patch.projection } : {}),
    })
    .where(eq(schema.cards.id, cardId));

  const [row] = await db.select()
    .from(schema.cards)
    .where(eq(schema.cards.id, cardId))
    .limit(1);

  return row ? rowToCard(row) : undefined;
}

export async function updateProcessProjection(processId: string, latestActId: string): Promise<void> {
  const cards = await listCardsForProcess(processId);
  for (const card of cards) {
    if (card.status === "open" || card.status === "waiting") {
      await updateCard(card.id, { latestActId });
    }
  }
}
