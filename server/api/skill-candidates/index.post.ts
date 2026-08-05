import { createSkillCandidateBodySchema } from "~~/server/schemas/skill-candidates";
import { createSkillCandidate } from "~~/server/utils/skill-promotion";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const body = await readValidatedBody(event, createSkillCandidateBodySchema.parse);
  const candidate = await createSkillCandidate({ userId, ...body });
  setResponseStatus(event, 201);
  return { candidate };
});
