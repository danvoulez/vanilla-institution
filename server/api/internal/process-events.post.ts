import { requireInternalRequest } from "~~/server/utils/internal-api";
import { reduceEvent, type IngestedEvent } from "~~/server/utils/process-reducer";
import { z } from "zod";

const bodySchema = z.object({
  sessionId: z.string().min(1),
  eventType: z.string().min(1),
  eventKey: z.string().optional(),
  turnId: z.string().optional(),
  sequence: z.number().optional(),
  stepIndex: z.number().optional(),
  callId: z.string().optional(),
  childSessionId: z.string().optional(),
  subagentName: z.string().optional(),
  toolName: z.string().optional(),
  message: z.string().optional(),
  output: z.string().optional(),
  status: z.string().optional(),
  error: z.object({
    code: z.string().optional(),
    message: z.string().optional(),
  }).optional(),
  wait: z.string().optional(),
  userId: z.string().optional(),
  processId: z.string().optional(),
  eventName: z.string().optional(),
  raw: z.unknown().optional(),
});

export default defineEventHandler(async (event) => {
  requireInternalRequest(event);
  const body = await readValidatedBody(event, bodySchema.parse);

  const ingestedEvent: IngestedEvent = {
    ...body,
    eventKey: body.eventKey ?? "",
    raw: body.raw ?? body,
  };

  const result = await reduceEvent(ingestedEvent);
  return result;
});
