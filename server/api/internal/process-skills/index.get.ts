import { requireInternalRequest } from "~~/server/utils/internal-api";
import {
  SKILL_ID_RE,
  createSkillSnapshot,
  parseProcessSkill,
  readProcessSkillFiles,
  resolveSkillDir,
} from "~~/server/utils/process-skill-parser";
import { z } from "zod";

const querySchema = z.object({
  // A skill id is a directory name — constrain it so it cannot walk out of the
  // skills directory.
  skillId: z.string().trim().regex(SKILL_ID_RE, "Skill id must be lowercase kebab-case"),
});

export default defineEventHandler(async (event) => {
  requireInternalRequest(event);
  const query = await getValidatedQuery(event, querySchema.parse);

  let files;
  try {
    files = await readProcessSkillFiles(resolveSkillDir(query.skillId));
  }
  catch {
    throw createError({
      statusCode: 404,
      statusMessage: `Skill "${query.skillId}" not found or missing process.yaml`,
    });
  }

  let skill;
  try {
    skill = parseProcessSkill(files.skillMarkdown, files.processYaml);
  }
  catch (e) {
    throw createError({
      statusCode: 422,
      statusMessage: `Skill "${query.skillId}" is not a valid process skill: ${e instanceof Error ? e.message : String(e)}`,
    });
  }

  return {
    skillId: query.skillId,
    skillMarkdown: files.skillMarkdown,
    processYaml: files.processYaml,
    snapshot: createSkillSnapshot(files.skillMarkdown, files.processYaml),
    hash: skill.hash,
    frontmatter: skill.frontmatter,
    body: skill.body,
  };
});
