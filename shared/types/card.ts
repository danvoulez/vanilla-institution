export type CardStatus = "open" | "waiting" | "completed" | "cancelled";

export interface Card {
  id: string;
  processId: string;
  title: string;
  kind: string;
  status: CardStatus;
  responsibleId: string | null;
  responsibleRole: string | null;
  skillRef: string | null;
  latestActId: string | null;
  nextAction: string | null;
  projection: unknown;
  createdAt: number;
  updatedAt: number;
}

export interface CardCreateInput {
  processId: string;
  title: string;
  kind: string;
  responsibleId?: string | null;
  responsibleRole?: string | null;
  skillRef?: string | null;
  latestActId?: string | null;
  nextAction?: string | null;
  projection?: unknown;
}

export interface CardPatch {
  title?: string;
  status?: CardStatus;
  responsibleId?: string | null;
  responsibleRole?: string | null;
  latestActId?: string;
  nextAction?: string | null;
  projection?: unknown;
}
