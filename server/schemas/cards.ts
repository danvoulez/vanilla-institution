import { z } from "zod";

export const cardIdParamsSchema = z.object({
  id: z.string().trim().uuid("Card id must be a UUID"),
});

export const createCardBodySchema = z.object({
  processId: z.string().trim().uuid(),
  title: z.string().trim().min(1).max(200),
  kind: z.string().trim().min(1).max(100),
  responsibleId: z.string().trim().optional(),
  responsibleRole: z.string().trim().optional(),
  skillRef: z.string().trim().optional(),
  nextAction: z.string().trim().optional(),
  projection: z.unknown().optional(),
});

export const patchCardBodySchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  status: z.enum(["open", "waiting", "completed", "cancelled"]).optional(),
  responsibleId: z.string().trim().nullable().optional(),
  responsibleRole: z.string().trim().nullable().optional(),
  nextAction: z.string().trim().nullable().optional(),
  projection: z.unknown().optional(),
});
