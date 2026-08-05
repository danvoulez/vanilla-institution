import { requireInternalRequest } from "~~/server/utils/internal-api";
import { createSkillCandidate } from "~~/server/utils/skill-promotion";
import { z } from "zod";

const bodySchema = z.object({
  userId: z.string().trim().min(1),
  processId: z.string().trim().uuid().optional(),
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().min(1).max(500),
  skillMarkdown: z.string().trim().min(1),
});

export default defineEventHandler(async (event) => {
  requireInternalRequest(event);
  const body = await readValidatedBody(event, bodySchema.parse);
  const candidate = await createSkillCandidate(body);
  setResponseStatus(event, 201);
  return { candidate };
});
