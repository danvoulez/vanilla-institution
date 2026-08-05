import { listSkillCandidates } from "~~/server/utils/skill-promotion";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const candidates = await listSkillCandidates(userId);
  return { candidates };
});
