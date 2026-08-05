export type SkillCandidateStatus = "draft" | "in_review" | "approved" | "rejected" | "published";

export interface SkillCandidate {
  id: string;
  processId: string | null;
  userId: string;
  name: string;
  description: string;
  skillMarkdown: string;
  status: SkillCandidateStatus;
  reviewNotes: string | null;
  version: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface SkillCandidateCreateInput {
  processId?: string;
  userId: string;
  name: string;
  description: string;
  skillMarkdown: string;
}

export interface SkillCandidatePatch {
  status?: SkillCandidateStatus;
  reviewNotes?: string;
  version?: string;
  skillMarkdown?: string;
  description?: string;
}
