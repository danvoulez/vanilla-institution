import { createSkillCandidateBodySchema } from "~~/server/schemas/skill-candidates";
import { assertProcessOwnedBy } from "~~/server/utils/process-intake";
import { createSkillCandidate } from "~~/server/utils/skill-promotion";
import { requireSessionUserId } from "~~/server/utils/session";

export default defineEventHandler(async (event) => {
  const userId = await requireSessionUserId(event);
  const body = await readValidatedBody(event, createSkillCandidateBodySchema.parse);
  // Linking a candidate to a process admits an act into that process's history.
  if (body.processId) {
    await assertProcessOwnedBy(userId, body.processId);
  }

  const candidate = await createSkillCandidate({ userId, ...body });
  setResponseStatus(event, 201);
  return { candidate };
});
