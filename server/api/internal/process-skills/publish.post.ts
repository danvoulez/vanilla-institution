import { requireInternalRequest } from "~~/server/utils/internal-api";
import { validateProcessSkill } from "~~/server/utils/process-skill-validator";
import { createSkillSnapshot, parseProcessSkill } from "~~/server/utils/process-skill-parser";
import { z } from "zod";
import { promises as fs } from "node:fs";
import { join } from "node:path";
import { existsSync } from "node:fs";

const bodySchema = z.object({
  skillMarkdown: z.string().min(50),
  processYaml: z.string().min(50),
  skillId: z.string().min(1).regex(/^[a-z0-9-]+$/, "Skill ID must be lowercase kebab-case"),
  overwrite: z.boolean().default(false),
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
  const body = await readValidatedBody(event, bodySchema.parse);

  // Parse and validate
  let skill;
  try {
    skill = parseProcessSkill(body.skillMarkdown, body.processYaml);
  }
  catch (e) {
    return createError({
      statusCode: 400,
      statusMessage: `Parse error: ${e instanceof Error ? e.message : String(e)}`,
    });
  }

  // Rule 3: ID must match skillId
  if (skill.frontmatter.institution.id !== body.skillId) {
    return createError({
      statusCode: 400,
      statusMessage: `institution.id "${skill.frontmatter.institution.id}" does not match skillId "${body.skillId}"`,
    });
  }

  // Validate references
  const snapshot = createSkillSnapshot(body.skillMarkdown, body.processYaml);
  const report = validateProcessSkill(snapshot);
  if (!report.valid) {
    return createError({
      statusCode: 400,
      statusMessage: "Skill validation failed",
      data: { errors: report.errors, warnings: report.warnings },
    });
  }

  const SKILLS_DIR = resolveSkillsDir();
  const skillDir = join(SKILLS_DIR, body.skillId);
  const skillPath = join(skillDir, "SKILL.md");
  const yamlPath = join(skillDir, "process.yaml");

  // Check if exists
  let exists = false;
  try {
    await fs.access(skillPath);
    exists = true;
  }
  catch {
    // doesn't exist
  }

  if (exists && !body.overwrite) {
    return createError({
      statusCode: 409,
      statusMessage: `Skill "${body.skillId}" already exists. Set overwrite: true to replace.`,
    });
  }

  // Write both files
  await fs.mkdir(skillDir, { recursive: true });
  await fs.writeFile(skillPath, body.skillMarkdown, "utf-8");
  await fs.writeFile(yamlPath, body.processYaml, "utf-8");

  return {
    published: true,
    skillId: body.skillId,
    version: skill.frontmatter.institution.version,
    hash: skill.hash,
    path: skillPath,
    overwritten: exists,
    warnings: report.warnings,
  };
});
