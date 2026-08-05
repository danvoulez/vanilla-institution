import { z } from "zod";

export const processIdParamsSchema = z.object({
  id: z.string().trim().uuid("Process id must be a UUID"),
});

export const createProcessBodySchema = z.object({
  problem: z.string().trim().min(1).max(2000),
  mode: z.enum(["exploratory", "typed"]).default("exploratory"),
  threadId: z.string().trim().uuid().optional(),
  rootSessionId: z.string().trim().optional(),
  skillRef: z.string().trim().optional(),
  skillVersion: z.string().trim().optional(),
});

export const patchProcessBodySchema = z.object({
  status: z.enum(["open", "waiting", "completed", "cancelled", "failed"]).optional(),
  rootSessionId: z.string().trim().optional(),
  skillRef: z.string().trim().optional(),
  skillVersion: z.string().trim().optional(),
});
