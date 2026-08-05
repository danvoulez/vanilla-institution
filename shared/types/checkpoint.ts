import type { ActorType } from "./process-act";

export type CheckpointDecision = "submitted" | "accepted" | "returned" | "rejected" | "escalated";

export interface Checkpoint {
  processId: string;
  cardId: string;
  responsibleId: string;
  role: string;
  inputDigest?: string;
  outputDigest?: string;
  decision: CheckpointDecision;
  nextResponsibleId?: string;
  nextRole?: string;
  recordedAt: number;
}

export interface CheckpointCreateInput {
  processId: string;
  cardId: string;
  responsibleId: string;
  role: string;
  decision: CheckpointDecision;
  /** Who judged. Defaults to "human"; a reviewer subagent records "employee". */
  actorType?: ActorType;
  inputDigest?: string;
  outputDigest?: string;
  nextResponsibleId?: string;
  nextRole?: string;
}
