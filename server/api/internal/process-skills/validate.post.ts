import { requireInternalRequest } from "~~/server/utils/internal-api";
import { validateProcessSkill } from "~~/server/utils/process-skill-validator";
import { createSkillSnapshot, parseProcessSkill } from "~~/server/utils/process-skill-parser";
import { z } from "zod";

const bodySchema = z.object({
  skillMarkdown: z.string().min(1),
  processYaml: z.string().optional(),
  expectedId: z.string().optional(),
});

export default defineEventHandler(async (event) => {
  requireInternalRequest(event);
  const body = await readValidatedBody(event, bodySchema.parse);

  // If processYaml is provided, create a combined snapshot for validation
  let snapshot: string;
  if (body.processYaml) {
    // Parse to check basic structure
    try {
      parseProcessSkill(body.skillMarkdown, body.processYaml);
    }
    catch (e) {
      return {
        valid: false,
        errors: [e instanceof Error ? e.message : String(e)],
        warnings: [] as string[],
      };
    }
    snapshot = createSkillSnapshot(body.skillMarkdown, body.processYaml);
  }
  else {
    // Legacy: raw is a combined string
    snapshot = body.skillMarkdown;
  }

  const report = validateProcessSkill(snapshot);

  // Rule 3: ID equals directory name (if expectedId provided)
  if (report.skill && body.expectedId) {
    if (report.skill.frontmatter.institution.id !== body.expectedId) {
      report.errors.push(`institution.id "${report.skill.frontmatter.institution.id}" does not match expected directory name "${body.expectedId}"`);
      report.valid = false;
    }
  }

  return report;
});
