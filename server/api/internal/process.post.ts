import { requireInternalRequest } from "~~/server/utils/internal-api";
import { createProcess } from "~~/server/utils/process-intake";
import { readProcessSkill, createSkillSnapshot } from "~~/server/utils/process-skill-parser";
import { promises as fs } from "node:fs";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";

const bodySchema = z.object({
  userId: z.string().trim().min(1),
  problem: z.string().trim().min(1).max(2000),
  mode: z.enum(["exploratory", "typed"]).default("exploratory"),
  threadId: z.string().trim().uuid().optional(),
  rootSessionId: z.string().trim().optional(),
  skillRef: z.string().trim().optional(),
  skillVersion: z.string().trim().optional(),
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

  let skillHash: string | undefined;
  let skillSnapshot: string | undefined;
  let currentState: string | undefined;

  // For typed processes, pin the skill snapshot
  if (body.mode === "typed" && body.skillRef) {
    const SKILLS_DIR = resolveSkillsDir();
    const skillDir = join(SKILLS_DIR, body.skillRef);
    try {
      const skill = await readProcessSkill(body.skillRef);
      const skillMd = await fs.readFile(join(skillDir, "SKILL.md"), "utf-8");
      const procYaml = await fs.readFile(join(skillDir, "process.yaml"), "utf-8");

      skillHash = skill.hash;
      skillSnapshot = createSkillSnapshot(skillMd, procYaml);
      currentState = skill.frontmatter.institution.initial_state;

      if (body.skillVersion && body.skillVersion !== skill.frontmatter.institution.version) {
        return createError({
          statusCode: 400,
          statusMessage: `Skill version mismatch: requested ${body.skillVersion}, found ${skill.frontmatter.institution.version}`,
        });
      }
      if (!body.skillVersion) {
        body.skillVersion = skill.frontmatter.institution.version;
      }
    }
    catch (e) {
      return createError({
        statusCode: 404,
        statusMessage: `Skill "${body.skillRef}" not found or missing process.yaml: ${e instanceof Error ? e.message : String(e)}`,
      });
    }
  }

  const process = await createProcess({
    ...body,
    skillHash,
    skillSnapshot,
    currentState,
  });
  setResponseStatus(event, 201);
  return { process };
});
