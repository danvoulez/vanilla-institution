import { defineTool } from "eve/tools";
import { z } from "zod";
import { proposeSkillCandidateRemote } from "../lib/process-internal.js";

export default defineTool({
  description:
    "Propose a Skill candidate from a successful exploratory process. " +
    "A Skill candidate is a draft procedure (as SKILL.md markdown) that, if reviewed and approved, " +
    "becomes a published Skill that future typed processes can pin. " +
    "The candidate is linked to the originating process and an admission act is recorded.",
  inputSchema: z.object({
    userId: z.string().min(1).describe("The authenticated user id"),
    processId: z.string().uuid().optional().describe("The originating process, if any"),
    name: z.string().min(1).max(100).describe("Skill name (kebab-case, e.g. 'supplier-onboarding')"),
    description: z.string().min(1).max(500).describe("One-line description of what this Skill does"),
    skillMarkdown: z.string().min(1).describe("The full SKILL.md content — instructions, steps, references"),
  }),
  async execute({ userId, processId, name, description, skillMarkdown }) {
    const { candidate } = await proposeSkillCandidateRemote({
      userId,
      processId,
      name,
      description,
      skillMarkdown,
    });

    return {
      candidateId: candidate.id,
      name: candidate.name,
      status: candidate.status,
    };
  },
});
