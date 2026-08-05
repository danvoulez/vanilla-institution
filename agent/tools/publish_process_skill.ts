import { defineTool } from "eve/tools";
import { z } from "zod";
import { publishProcessSkillRemote } from "../lib/process-internal.js";

export default defineTool({
  description:
    "Publish a validated Process Skill to the repository filesystem. " +
    "Writes SKILL.md and process.yaml to agent/skills/<skillId>/. " +
    "The Skill becomes available for typed processes after the next Eve build/deploy. " +
    "Only publish after the human has confirmed the proposal. " +
    "Set overwrite: true to replace an existing Skill (creates a new version).",
  inputSchema: z.object({
    skillMarkdown: z.string().min(50).describe("The complete, validated SKILL.md file content"),
    processYaml: z.string().min(50).describe("The complete, validated process.yaml file content"),
    skillId: z.string().min(1).regex(/^[a-z0-9-]+$/).describe(
      "Skill directory name (lowercase kebab-case). Must match institution.id in process.yaml.",
    ),
    overwrite: z.boolean().default(false).describe("Whether to overwrite an existing Skill at this path"),
  }),
  async execute({ skillMarkdown, processYaml, skillId, overwrite }) {
    const result = await publishProcessSkillRemote(skillMarkdown, processYaml, skillId, overwrite);

    return {
      published: result.published,
      skillId: result.skillId,
      version: result.version,
      hash: result.hash,
      path: result.path,
      overwritten: result.overwritten,
      warnings: result.warnings,
      message: `Skill "${skillId}" v${result.version} published to ${result.path}. ` +
        "It will be active after the next Eve build/deploy.",
    };
  },
});
