import { defineTool } from "eve/tools";
import { z } from "zod";
import { validateProcessSkillRemote } from "../lib/process-internal.js";

export default defineTool({
  description:
    "Propose a complete Process Skill. " +
    "A Process Skill defines a process type with states, transitions, capabilities, roles, and completion rules. " +
    "The Skill consists of two files: SKILL.md (Eve-native, with description and Markdown body) " +
    "and process.yaml (the institution contract with states, transitions, capabilities, roles, completion rules). " +
    "Returns validation results — the human must confirm before publishing. " +
    "Always propose the ENTIRE files, not fragments.",
  inputSchema: z.object({
    skillMarkdown: z.string().min(50).describe(
      "The complete SKILL.md file content — Eve-native frontmatter (description only) + Markdown body with state instructions.",
    ),
    processYaml: z.string().min(50).describe(
      "The complete process.yaml file content — the institution contract with schema, id, title, version, status, " +
      "purpose, intake, output, roles, capabilities, initial_state, states, subprocesses, completion, learning, extensions.",
    ),
    expectedId: z.string().optional().describe("Expected directory name — must match institution.id in process.yaml"),
  }),
  async execute({ skillMarkdown, processYaml, expectedId }) {
    const report = await validateProcessSkillRemote(skillMarkdown, processYaml, expectedId);

    return {
      valid: report.valid,
      errors: report.errors,
      warnings: report.warnings,
      hash: report.skill?.hash,
      message: report.valid
        ? "Skill is valid. Present it to the human for confirmation before publishing."
        : "Skill has validation errors. Fix them before presenting to the human.",
    };
  },
});
