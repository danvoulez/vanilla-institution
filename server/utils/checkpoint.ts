import { admitAct } from "~~/server/utils/act-admission";
import { getCardById, updateCard } from "~~/server/utils/process-projection";
import type { CardPatch } from "#shared/types/card";
import type { CheckpointCreateInput } from "#shared/types/checkpoint";

export async function recordCheckpoint(input: CheckpointCreateInput) {
  // A checkpoint updates one card inside one process. Without this the cardId
  // would let a checkpoint on one process mutate a card belonging to another.
  const card = await getCardById(input.cardId);
  if (!card || card.processId !== input.processId) {
    throw createError({
      statusCode: 404,
      statusMessage: "Card not found for this process",
    });
  }

  const act = await admitAct({
    processId: input.processId,
    // Checkpoints are recorded by whoever judged the work — a person at a human
    // checkpoint, or the reviewer employee at a delegated one. Attributing every
    // checkpoint to a human would misstate the record.
    actorType: input.actorType ?? "human",
    type: "checkpoint",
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

  const cardPatch: CardPatch = {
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

  await updateCard(input.cardId, cardPatch);

  return act;
}
