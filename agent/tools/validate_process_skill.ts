import { defineTool } from "eve/tools";
import { z } from "zod";
import { validateProcessSkillRemote } from "../lib/process-internal.js";

export default defineTool({
  description:
    "Validate a proposed Process Skill against the process-skill/v1 contract. " +
    "Checks process.yaml schema, state references, transition targets, role/capability declarations, " +
    "terminal states, completion rules, and SKILL.md body sections. " +
    "Use this before publishing or when editing an existing Skill.",
  inputSchema: z.object({
    skillMarkdown: z.string().min(50).describe("The complete SKILL.md file content"),
    processYaml: z.string().min(50).describe("The complete process.yaml file content"),
    expectedId: z.string().optional().describe("Expected skill directory name — must match institution.id"),
  }),
  async execute({ skillMarkdown, processYaml, expectedId }) {
    const report = await validateProcessSkillRemote(skillMarkdown, processYaml, expectedId);

    return {
      valid: report.valid,
      errors: report.errors,
      warnings: report.warnings,
      errorCount: report.errors.length,
      warningCount: report.warnings.length,
    };
  },
});
