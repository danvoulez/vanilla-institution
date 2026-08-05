export type EmployeeRunStatus = "pending" | "running" | "completed" | "failed" | "returned";

export interface EmployeeRun {
  id: string;
  processId: string;
  childSessionId: string | null;
  subagentId: string | null;
  role: string;
  responsibleId: string | null;
  task: string;
  status: EmployeeRunStatus;
  result: unknown;
  startedAt: number;
  completedAt: number | null;
  createdAt: number;
}

export interface EmployeeRunCreateInput {
  processId: string;
  role: string;
  task: string;
  subagentId?: string;
  childSessionId?: string;
  responsibleId?: string;
}

export interface EmployeeRunPatch {
  status?: EmployeeRunStatus;
  result?: unknown;
  completedAt?: number;
  childSessionId?: string;
}
