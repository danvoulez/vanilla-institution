import { appOrigin, internalHeaders } from "./internal-api.js";
import type { ProcessRecord } from "../../shared/types/process.js";
import type { ProcessAct } from "../../shared/types/process-act.js";
import type { Card } from "../../shared/types/card.js";
import type { EmployeeRun } from "../../shared/types/employee-run.js";
import type { SkillCandidate } from "../../shared/types/skill-candidate.js";

export interface ProcessCreateInput {
  userId: string;
  problem: string;
  mode?: "exploratory" | "typed";
  threadId?: string;
  rootSessionId?: string;
  skillRef?: string;
  skillVersion?: string;
}

export async function createProcessRemote(input: ProcessCreateInput) {
  const response = await fetch(`${appOrigin()}/api/internal/process`, {
    method: "POST",
    headers: internalHeaders(),
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(`Failed to create process: ${response.status}`);
  }

  return response.json() as Promise<{ process: ProcessRecord }>;
}

export async function getProcessRemote(userId: string, processId: string) {
  const params = new URLSearchParams({ userId, processId });
  const response = await fetch(`${appOrigin()}/api/internal/process?${params}`, {
    headers: internalHeaders(),
  });

  if (!response.ok) {
    return undefined;
  }

  return response.json() as Promise<{
    process: ProcessRecord;
    acts: ProcessAct[];
    cards: Card[];
    employeeRuns: EmployeeRun[];
  }>;
}

export interface ActCreateInput {
  processId: string;
  type: string;
  actorType: "human" | "employee" | "institution" | "system";
  actorId: string;
  actorRole?: string;
  sourceSessionId?: string;
  sourceEventId?: string;
  payload?: unknown;
}

export async function admitActRemote(input: ActCreateInput) {
  const response = await fetch(`${appOrigin()}/api/internal/process-act`, {
    method: "POST",
    headers: internalHeaders(),
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(`Failed to admit act: ${response.status}`);
  }

  return response.json() as Promise<{ act: ProcessAct }>;
}

export interface CheckpointInput {
  processId: string;
  cardId: string;
  responsibleId: string;
  role: string;
  decision: "submitted" | "accepted" | "returned" | "rejected" | "escalated";
  actorType?: "human" | "employee" | "institution" | "system";
  inputDigest?: string;
  outputDigest?: string;
  nextResponsibleId?: string;
  nextRole?: string;
}

export async function recordCheckpointRemote(input: CheckpointInput) {
  const response = await fetch(`${appOrigin()}/api/internal/checkpoint`, {
    method: "POST",
    headers: internalHeaders(),
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(`Failed to record checkpoint: ${response.status}`);
  }

  return response.json() as Promise<{ act: ProcessAct }>;
}

export interface SkillCandidateInput {
  userId: string;
  processId?: string;
  name: string;
  description: string;
  skillMarkdown: string;
}

export async function proposeSkillCandidateRemote(input: SkillCandidateInput) {
  const response = await fetch(`${appOrigin()}/api/internal/skill-candidate`, {
    method: "POST",
    headers: internalHeaders(),
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(`Failed to propose skill candidate: ${response.status}`);
  }

  return response.json() as Promise<{ candidate: SkillCandidate }>;
}

export async function validateProcessSkillRemote(skillMarkdown: string, processYaml?: string, expectedId?: string) {
  const response = await fetch(`${appOrigin()}/api/internal/process-skills/validate`, {
    method: "POST",
    headers: internalHeaders(),
    body: JSON.stringify({ skillMarkdown, processYaml, expectedId }),
  });

  return response.json() as Promise<{
    valid: boolean;
    errors: string[];
    warnings: string[];
    skill?: { hash: string; frontmatter: unknown };
  }>;
}

export async function publishProcessSkillRemote(skillMarkdown: string, processYaml: string, skillId: string, overwrite = false) {
  const response = await fetch(`${appOrigin()}/api/internal/process-skills/publish`, {
    method: "POST",
    headers: internalHeaders(),
    body: JSON.stringify({ skillMarkdown, processYaml, skillId, overwrite }),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(`Failed to publish skill: ${response.status} ${JSON.stringify(body)}`);
  }

  return response.json() as Promise<{
    published: boolean;
    skillId: string;
    version: string;
    hash: string;
    path: string;
    overwritten: boolean;
    warnings: string[];
  }>;
}

export async function getProcessSkillRemote(skillId: string) {
  const params = new URLSearchParams({ skillId });
  const response = await fetch(`${appOrigin()}/api/internal/process-skills?${params}`, {
    headers: internalHeaders(),
  });

  if (!response.ok) return undefined;

  return response.json() as Promise<{
    skillId: string;
    skillMarkdown: string;
    processYaml: string;
    snapshot: string;
    hash: string;
    frontmatter: unknown;
    body: string;
  }>;
}

export async function emitProcessEventRemote(processId: string, eventName: string, sessionId?: string) {
  const response = await fetch(`${appOrigin()}/api/internal/process-events`, {
    method: "POST",
    headers: internalHeaders(),
    body: JSON.stringify({
      sessionId: sessionId ?? "reducer-direct",
      eventType: "process.event",
      eventName,
      processId,
      // A state machine legitimately revisits a state — rejected work is reworked
      // and resubmitted under the same event name. Without an occurrence marker
      // the reducer's dedup would swallow every submission after the first.
      turnId: crypto.randomUUID(),
    }),
  });

  if (!response.ok) {
    throw new Error(`Failed to emit process event: ${response.status}`);
  }

  return response.json() as Promise<{
    ingested: boolean;
    processId: string | null;
    actId: string | null;
    action: string;
    stateTransition?: { from: string; to: string };
  }>;
}
