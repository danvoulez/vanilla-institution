import { skillCandidateIdParamsSchema } from "~~/server/schemas/skill-candidates";
import { getSkillCandidate } from "~~/server/utils/skill-promotion";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const { id } = await getValidatedRouterParams(event, skillCandidateIdParamsSchema.parse);
  const candidate = await getSkillCandidate(userId, id);
  if (!candidate) {
    throw createError({ statusCode: 404, statusMessage: "Skill candidate not found" });
  }
  return { candidate };
});
