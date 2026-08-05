import { z } from "zod";

/**
 * Boundary schema for the Eve runtime's `GET /eve/v1/info` payload.
 *
 * Mirrors `AgentInfoResponse` as shipped in eve@0.20.0. The runtime stamps
 * every payload with `kind: "eve-agent-info"` and `version: 1`; eve's own eval
 * target rejects anything else, so those two fields are the contract pin. When
 * an eve upgrade changes them, validation here fails loudly instead of letting
 * the institution reinterpret an unfamiliar shape.
 *
 * Strictness policy: fields the institution consumes are typed; everything else
 * passes through. Over-specifying fields we never read would turn harmless
 * upstream additions into false breakage.
 */

export const EVE_AGENT_INFO_KIND = "eve-agent-info";
export const EVE_AGENT_INFO_VERSION = 1;

/** Where an authored surface entry came from on disk. */
export const agentInfoSourceSchema = z.object({
  exportName: z.string().optional(),
  logicalPath: z.string(),
  sourceId: z.string().optional(),
  sourceKind: z.string(),
}).passthrough();

/**
 * A concrete tool.
 *
 * `requiresApproval` is the only statically knowable fact about a tool's
 * approval policy — the policy itself is a function evaluated per call. It is
 * enough to validate that a Process Skill declaring `approval: human` on a
 * capability points at a tool that actually gates.
 */
export const agentInfoToolEntrySchema = agentInfoSourceSchema.extend({
  description: z.string(),
  hasAuth: z.boolean(),
  hasExecute: z.boolean(),
  inputSchema: z.unknown(),
  name: z.string(),
  origin: z.enum(["authored", "framework"]),
  outputSchema: z.unknown(),
  requiresApproval: z.boolean(),
}).passthrough();

export const agentInfoFrameworkToolEntrySchema = agentInfoToolEntrySchema.extend({
  status: z.enum(["active", "disabled", "replaced"]),
}).passthrough();

/**
 * A `defineDynamic` resolver.
 *
 * This is a *descriptor of a resolver*, not a resolved tool. Dynamic tools are
 * produced per session from the events named in `eventNames`, so the effective
 * capability set of a given principal is never readable from this endpoint.
 * Anything that needs effective capabilities must observe the session itself.
 */
export const agentInfoDynamicResolverSchema = agentInfoSourceSchema.extend({
  eventNames: z.array(z.string()),
  origin: z.enum(["authored", "framework"]),
  slug: z.string(),
}).passthrough();

export const agentInfoToolsSchema = z.object({
  authored: z.array(agentInfoToolEntrySchema),
  available: z.array(agentInfoToolEntrySchema),
  disabledFramework: z.array(z.string()),
  dynamic: z.array(agentInfoDynamicResolverSchema),
  framework: z.array(agentInfoFrameworkToolEntrySchema),
  reserved: z.array(z.string()),
}).passthrough();

/**
 * A published procedure.
 *
 * `metadata` is a flat string map, so a nested institution contract cannot ride
 * here. The Process Skill contract is served by an authored channel on the Eve
 * service instead — see docs/CURRENT-STATE.md.
 */
export const agentInfoSkillEntrySchema = agentInfoSourceSchema.extend({
  description: z.string(),
  license: z.string().optional(),
  markdown: z.string(),
  metadata: z.record(z.string(), z.string()).optional(),
  name: z.string(),
}).passthrough();

/** A subagent. Counts only — the child's own surface is not nested here. */
export const agentInfoSubagentEntrySchema = agentInfoSourceSchema.extend({
  description: z.string(),
  entryPath: z.string(),
  name: z.string(),
  nodeId: z.string(),
  rootPath: z.string(),
  summary: z.object({
    channels: z.number(),
    connections: z.number(),
    hooks: z.number(),
    instructions: z.boolean(),
    schedules: z.number(),
    skills: z.number(),
    tools: z.number(),
  }).passthrough(),
}).passthrough();

export const agentInfoChannelEntrySchema = agentInfoSourceSchema.extend({
  adapterKind: z.string().optional(),
  method: z.string(),
  name: z.string(),
  origin: z.enum(["authored", "framework"]),
  urlPath: z.string(),
}).passthrough();

export const agentInfoConnectionEntrySchema = agentInfoSourceSchema.extend({
  connectionName: z.string(),
  description: z.string(),
  hasApproval: z.boolean(),
  hasAuthorization: z.boolean(),
  protocol: z.string(),
  url: z.string(),
}).passthrough();

export const agentInfoHookEntrySchema = agentInfoSourceSchema.extend({
  eventNames: z.array(z.string()),
  slug: z.string(),
}).passthrough();

export const agentInfoScheduleEntrySchema = agentInfoSourceSchema.extend({
  cron: z.string(),
  hasRun: z.boolean(),
  markdown: z.string().optional(),
  name: z.string(),
}).passthrough();

/**
 * The full payload.
 *
 * `instructions.static.markdown` is the agent's system prompt and
 * `skills[].markdown` is each procedure in full. Neither may be forwarded to a
 * browser without redaction.
 */
export const eveAgentInfoV1Schema = z.object({
  agent: z.object({
    agentRoot: z.string(),
    appRoot: z.string(),
    description: z.string().optional(),
    model: z.object({ id: z.string() }).passthrough(),
    name: z.string(),
  }).passthrough(),
  capabilities: z.object({ devRoutes: z.boolean() }).passthrough(),
  channels: z.object({
    authored: z.array(agentInfoChannelEntrySchema),
    available: z.array(agentInfoChannelEntrySchema),
  }).passthrough(),
  connections: z.array(agentInfoConnectionEntrySchema),
  diagnostics: z.object({
    discoveryErrors: z.number(),
    discoveryWarnings: z.number(),
  }).passthrough(),
  hooks: z.array(agentInfoHookEntrySchema),
  instructions: z.object({
    dynamic: z.array(agentInfoDynamicResolverSchema),
    static: z.object({ markdown: z.string(), name: z.string() }).passthrough().nullable(),
  }).passthrough(),
  kind: z.literal(EVE_AGENT_INFO_KIND),
  mode: z.enum(["development", "production"]),
  schedules: z.array(agentInfoScheduleEntrySchema),
  skills: z.object({
    dynamic: z.array(agentInfoDynamicResolverSchema),
    static: z.array(agentInfoSkillEntrySchema),
  }).passthrough(),
  subagents: z.object({
    local: z.array(agentInfoSubagentEntrySchema),
    total: z.number(),
  }).passthrough(),
  tools: agentInfoToolsSchema,
  version: z.literal(EVE_AGENT_INFO_VERSION),
}).passthrough();

export type EveAgentInfoV1 = z.infer<typeof eveAgentInfoV1Schema>;
export type AgentInfoToolEntry = z.infer<typeof agentInfoToolEntrySchema>;
export type AgentInfoDynamicResolver = z.infer<typeof agentInfoDynamicResolverSchema>;
export type AgentInfoSkillEntry = z.infer<typeof agentInfoSkillEntrySchema>;
export type AgentInfoSubagentEntry = z.infer<typeof agentInfoSubagentEntrySchema>;
export type AgentInfoConnectionEntry = z.infer<typeof agentInfoConnectionEntrySchema>;

/**
 * Parse a `/eve/v1/info` payload, failing loudly on an unrecognised contract.
 *
 * Never hand the result straight to a browser: redact `instructions.static` and
 * `skills[].markdown` first.
 */
export function parseEveAgentInfo(payload: unknown): EveAgentInfoV1 {
  return eveAgentInfoV1Schema.parse(payload);
}
