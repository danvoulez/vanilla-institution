import { requireInternalRequest } from "~~/server/utils/internal-api";
import { createProcess } from "~~/server/utils/process-intake";
import {
  createSkillSnapshot,
  readProcessSkillFiles,
  parseProcessSkill,
  resolveSkillDir,
} from "~~/server/utils/process-skill-parser";
import { z } from "zod";

const bodySchema = z.object({
  userId: z.string().trim().min(1),
  problem: z.string().trim().min(1).max(2000),
  mode: z.enum(["exploratory", "typed"]).default("exploratory"),
  threadId: z.string().trim().uuid().optional(),
  rootSessionId: z.string().trim().min(1).optional(),
  skillRef: z.string().trim().optional(),
  skillVersion: z.string().trim().optional(),
});

export default defineEventHandler(async (event) => {
  requireInternalRequest(event);
  const body = await readValidatedBody(event, bodySchema.parse);

  if (body.mode === "typed" && !body.skillRef) {
    throw createError({
      statusCode: 400,
      statusMessage: "A typed process requires skillRef",
    });
  }

  let skillHash: string | undefined;
  let skillVersion = body.skillVersion;
  let skillSnapshot: string | undefined;
  let currentState: string | undefined;

  // For typed processes, pin the skill snapshot so the contract the process runs
  // under cannot change underneath it when the Skill is later edited.
  if (body.mode === "typed" && body.skillRef) {
    const skillRef = body.skillRef;

    let skillDir: string;
    try {
      skillDir = resolveSkillDir(skillRef);
    }
    catch (e) {
      throw createError({
        statusCode: 400,
        statusMessage: e instanceof Error ? e.message : String(e),
      });
    }

    // Read the files once and derive both hash and snapshot from them. Reading
    // the skill and then re-reading the files separately could pin a snapshot
    // that does not match the hash.
    let files;
    try {
      files = await readProcessSkillFiles(skillDir);
    }
    catch (e) {
      throw createError({
        statusCode: 404,
        statusMessage: `Skill "${skillRef}" not found or missing process.yaml: ${e instanceof Error ? e.message : String(e)}`,
      });
    }

    let skill;
    try {
      skill = parseProcessSkill(files.skillMarkdown, files.processYaml);
    }
    catch (e) {
      throw createError({
        statusCode: 422,
        statusMessage: `Skill "${skillRef}" is not a valid process skill: ${e instanceof Error ? e.message : String(e)}`,
      });
    }

    const declaredVersion = skill.frontmatter.institution.version;
    if (body.skillVersion && body.skillVersion !== declaredVersion) {
      throw createError({
        statusCode: 409,
        statusMessage: `Skill version mismatch: requested ${body.skillVersion}, found ${declaredVersion}`,
      });
    }

    skillHash = skill.hash;
    skillVersion = declaredVersion;
    skillSnapshot = createSkillSnapshot(files.skillMarkdown, files.processYaml);
    currentState = skill.frontmatter.institution.initial_state;
  }

  const process = await createProcess({
    ...body,
    skillVersion,
    skillHash,
    skillSnapshot,
    currentState,
  });

  setResponseStatus(event, 201);
  return { process };
});
