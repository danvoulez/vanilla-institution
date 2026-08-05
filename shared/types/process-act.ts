export type ActorType = "human" | "employee" | "institution" | "system";

export interface ProcessAct {
  id: string;
  processId: string;
  sourceSessionId: string | null;
  sourceEventId: string | null;
  type: string;
  actorType: ActorType;
  actorId: string;
  actorRole: string | null;
  payload: unknown;
  previousActHash: string | null;
  hash: string | null;
  admittedAt: number;
  createdAt: number;
}

export interface ProcessActCreateInput {
  processId: string;
  type: string;
  actorType: ActorType;
  actorId: string;
  actorRole?: string;
  sourceSessionId?: string;
  sourceEventId?: string;
  payload?: unknown;
}
