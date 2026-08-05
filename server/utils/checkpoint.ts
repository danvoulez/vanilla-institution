import { eq } from "drizzle-orm";
import { db, schema } from "@nuxthub/db";
import { admitAct } from "~~/server/utils/act-admission";
import { updateCard } from "~~/server/utils/process-projection";
import type { CheckpointCreateInput } from "#shared/types/checkpoint";

export async function recordCheckpoint(input: CheckpointCreateInput) {
  const act = await admitAct({
    processId: input.processId,
    type: "checkpoint",
    actorType: "human",
    actorId: input.responsibleId,
    actorRole: input.role,
    payload: {
      cardId: input.cardId,
      decision: input.decision,
      inputDigest: input.inputDigest,
      outputDigest: input.outputDigest,
      nextResponsibleId: input.nextResponsibleId,
      nextRole: input.nextRole,
    },
  });

  const cardPatch: Record<string, unknown> = {
    latestActId: act.id,
  };

  if (input.decision === "accepted") {
    cardPatch.status = "completed";
    cardPatch.nextAction = null;
  }
  else if (input.decision === "returned") {
    cardPatch.status = "open";
    cardPatch.nextAction = "Revise and resubmit";
  }
  else if (input.decision === "rejected") {
    cardPatch.status = "cancelled";
  }
  else if (input.decision === "escalated") {
    cardPatch.status = "waiting";
    cardPatch.nextAction = "Awaiting escalation review";
  }

  if (input.nextResponsibleId) {
    cardPatch.responsibleId = input.nextResponsibleId;
    cardPatch.responsibleRole = input.nextRole ?? null;
  }

  await updateCard(input.cardId, cardPatch as Parameters<typeof updateCard>[1]);

  return act;
}
