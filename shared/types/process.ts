export type ProcessMode = "exploratory" | "typed";
export type ProcessStatus = "open" | "waiting" | "completed" | "cancelled" | "failed";

export interface ProcessRecord {
  id: string;
  userId: string;
  threadId: string | null;
  rootSessionId: string | null;
  problem: string;
  mode: ProcessMode;
  skillRef: string | null;
  skillVersion: string | null;
  skillHash: string | null;
  skillSnapshot: string | null;
  currentState: string | null;
  status: ProcessStatus;
  openedAt: number;
  closedAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface ProcessSummary {
  id: string;
  userId: string;
  problem: string;
  mode: ProcessMode;
  status: ProcessStatus;
  skillRef: string | null;
  skillHash: string | null;
  currentState: string | null;
  openedAt: number;
  closedAt: number | null;
  updatedAt: number;
}

export interface ProcessCreateInput {
  userId: string;
  problem: string;
  mode: ProcessMode;
  threadId?: string;
  rootSessionId?: string;
  skillRef?: string;
  skillVersion?: string;
  skillHash?: string;
  skillSnapshot?: string;
  currentState?: string;
}

export interface ProcessPatch {
  status?: ProcessStatus;
  rootSessionId?: string;
  skillRef?: string;
  skillVersion?: string;
  skillHash?: string;
  skillSnapshot?: string;
  currentState?: string;
  closedAt?: number;
}
