import { requireInternalRequest } from "~~/server/utils/internal-api";
import { validateProcessSkill } from "~~/server/utils/process-skill-validator";
import {
  SKILL_ID_RE,
  createSkillSnapshot,
  parseProcessSkill,
  resolveSkillDir,
} from "~~/server/utils/process-skill-parser";
import { z } from "zod";
import { promises as fs } from "node:fs";
import { join } from "node:path";

const bodySchema = z.object({
  skillMarkdown: z.string().min(50),
  processYaml: z.string().min(50),
  skillId: z.string().trim().regex(SKILL_ID_RE, "Skill ID must be lowercase kebab-case"),
  overwrite: z.boolean().default(false),
});

export default defineEventHandler(async (event) => {
  requireInternalRequest(event);
  const body = await readValidatedBody(event, bodySchema.parse);

  // Parse and validate
  let skill;
  try {
    skill = parseProcessSkill(body.skillMarkdown, body.processYaml);
  }
  catch (e) {
    throw createError({
      statusCode: 400,
      statusMessage: `Parse error: ${e instanceof Error ? e.message : String(e)}`,
    });
  }

  // Rule 3: ID must match skillId
  if (skill.frontmatter.institution.id !== body.skillId) {
    throw createError({
      statusCode: 400,
      statusMessage: `institution.id "${skill.frontmatter.institution.id}" does not match skillId "${body.skillId}"`,
    });
  }

  // Validate references
  const snapshot = createSkillSnapshot(body.skillMarkdown, body.processYaml);
  const report = validateProcessSkill(snapshot);
  if (!report.valid) {
    throw createError({
      statusCode: 400,
      statusMessage: "Skill validation failed",
      data: { errors: report.errors, warnings: report.warnings },
    });
  }

  const skillDir = resolveSkillDir(body.skillId);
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
    throw createError({
      statusCode: 409,
      statusMessage: `Skill "${body.skillId}" already exists. Set overwrite: true to replace.`,
    });
  }

  // Write both files. Publishing writes to the repository working tree, which is
  // only possible where that tree is writable — a serverless deployment has a
  // read-only filesystem, so surface that as an explicit answer instead of a
  // generic 500.
  try {
    await fs.mkdir(skillDir, { recursive: true });
    await fs.writeFile(skillPath, body.skillMarkdown, "utf-8");
    await fs.writeFile(yamlPath, body.processYaml, "utf-8");
  }
  catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    if (code === "EROFS" || code === "EACCES" || code === "EPERM") {
      throw createError({
        statusCode: 501,
        statusMessage:
          "Publishing writes Skill files to the repository, which is not possible on a read-only "
          + "deployment filesystem. Run this against a local checkout and commit the result.",
      });
    }
    throw e;
  }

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
