import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { admitAct } from "~~/server/utils/act-admission";
import type {
  SkillCandidate,
  SkillCandidateCreateInput,
  SkillCandidatePatch,
} from "#shared/types/skill-candidate";

function rowToCandidate(row: typeof schema.skillCandidates.$inferSelect): SkillCandidate {
  return {
    id: row.id,
    processId: row.processId,
    userId: row.userId,
    name: row.name,
    description: row.description,
    skillMarkdown: row.skillMarkdown,
    status: row.status as SkillCandidate["status"],
    reviewNotes: row.reviewNotes,
    version: row.version,
    createdAt: row.createdAt.getTime(),
    updatedAt: row.updatedAt.getTime(),
  };
}

export async function listSkillCandidates(userId: string): Promise<SkillCandidate[]> {
  const rows = await db.select()
    .from(schema.skillCandidates)
    .where(eq(schema.skillCandidates.userId, userId))
    .orderBy(desc(schema.skillCandidates.updatedAt));

  return rows.map(rowToCandidate);
}

export async function getSkillCandidate(userId: string, id: string): Promise<SkillCandidate | undefined> {
  const [row] = await db.select()
    .from(schema.skillCandidates)
    .where(and(
      eq(schema.skillCandidates.id, id),
      eq(schema.skillCandidates.userId, userId),
    ))
    .limit(1);

  return row ? rowToCandidate(row) : undefined;
}

export async function createSkillCandidate(input: SkillCandidateCreateInput): Promise<SkillCandidate> {
  const id = crypto.randomUUID();
  await db.insert(schema.skillCandidates).values({
    id,
    processId: input.processId ?? null,
    userId: input.userId,
    name: input.name,
    description: input.description,
    skillMarkdown: input.skillMarkdown,
    status: "draft",
  });

  if (input.processId) {
    await admitAct({
      processId: input.processId,
      type: "skill_candidate_proposed",
      actorType: "institution",
      actorId: input.userId,
      payload: { candidateId: id, name: input.name },
    });
  }

  const created = await getSkillCandidate(input.userId, id);
  if (!created) {
    throw createError({ statusCode: 500, statusMessage: "Failed to create skill candidate" });
  }

  return created;
}

export async function updateSkillCandidate(
  userId: string,
  id: string,
  patch: SkillCandidatePatch,
): Promise<SkillCandidate | undefined> {
  const existing = await getSkillCandidate(userId, id);
  if (!existing) return undefined;

  await db.update(schema.skillCandidates)
    .set({
      ...(patch.status !== undefined ? { status: patch.status } : {}),
      ...(patch.reviewNotes !== undefined ? { reviewNotes: patch.reviewNotes } : {}),
      ...(patch.version !== undefined ? { version: patch.version } : {}),
      ...(patch.skillMarkdown !== undefined ? { skillMarkdown: patch.skillMarkdown } : {}),
      ...(patch.description !== undefined ? { description: patch.description } : {}),
    })
    .where(and(
      eq(schema.skillCandidates.id, id),
      eq(schema.skillCandidates.userId, userId),
    ));

  if (patch.status === "approved" && existing.processId) {
    await admitAct({
      processId: existing.processId,
      type: "skill_candidate_approved",
      actorType: "human",
      actorId: userId,
      actorRole: "reviewer",
      payload: { candidateId: id, name: existing.name },
    });
  }

  return getSkillCandidate(userId, id);
}
