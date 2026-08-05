import { skillCandidateIdParamsSchema, patchSkillCandidateBodySchema } from "~~/server/schemas/skill-candidates";
import { getSkillCandidate, updateSkillCandidate } from "~~/server/utils/skill-promotion";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const { id } = await getValidatedRouterParams(event, skillCandidateIdParamsSchema.parse);
  const body = await readValidatedBody(event, patchSkillCandidateBodySchema.parse);
  const candidate = await updateSkillCandidate(userId, id, body);
  if (!candidate) {
    throw createError({ statusCode: 404, statusMessage: "Skill candidate not found" });
  }
  return { candidate };
});
