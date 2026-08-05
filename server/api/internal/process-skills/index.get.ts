import { requireInternalRequest } from "~~/server/utils/internal-api";
import { readProcessSkill, createSkillSnapshot } from "~~/server/utils/process-skill-parser";
import { promises as fs } from "node:fs";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const querySchema = z.object({
  skillId: z.string().min(1),
});

function resolveSkillsDir(): string {
  const cwd = process.cwd();
  const candidates = [
    join(cwd, "agent", "skills"),
    join(cwd, "..", "agent", "skills"),
    join(cwd, "..", "..", "agent", "skills"),
  ];
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return join(cwd, "agent", "skills");
}

export default defineEventHandler(async (event) => {
  requireInternalRequest(event);
  const query = await getValidatedQuery(event, querySchema.parse);

  const SKILLS_DIR = resolveSkillsDir();
  const skillDir = join(SKILLS_DIR, query.skillId);

  let skill;
  try {
    skill = await readProcessSkill(query.skillId);
  }
  catch {
    return createError({
      statusCode: 404,
      statusMessage: `Skill "${query.skillId}" not found or missing process.yaml`,
    });
  }

  // Read raw files for the response
  const skillMarkdown = await fs.readFile(join(skillDir, "SKILL.md"), "utf-8");
  const processYaml = await fs.readFile(join(skillDir, "process.yaml"), "utf-8");

  return {
    skillId: query.skillId,
    skillMarkdown,
    processYaml,
    snapshot: createSkillSnapshot(skillMarkdown, processYaml),
    hash: skill.hash,
    frontmatter: skill.frontmatter,
    body: skill.body,
  };
});
