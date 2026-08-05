import { z } from "zod";

export const skillCandidateIdParamsSchema = z.object({
  id: z.string().trim().uuid("Skill candidate id must be a UUID"),
});

export const createSkillCandidateBodySchema = z.object({
  processId: z.string().trim().uuid().optional(),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(500),
  skillMarkdown: z.string().trim().min(1),
});

export const patchSkillCandidateBodySchema = z.object({
  status: z.enum(["draft", "in_review", "approved", "rejected", "published"]).optional(),
  reviewNotes: z.string().trim().optional(),
  version: z.string().trim().optional(),
  skillMarkdown: z.string().trim().optional(),
  description: z.string().trim().optional(),
});
