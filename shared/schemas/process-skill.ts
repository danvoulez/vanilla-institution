import { z } from "zod";

export const PROCESS_SKILL_SCHEMA_VERSION = "process-skill/v1";

export const jsonSchemaSchema = z.object({
  type: z.literal("object").optional(),
  properties: z.record(z.string(), z.unknown()).optional(),
  required: z.array(z.string()).optional(),
}).passthrough();

export const roleSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  subagent: z.string().min(1),
});

/**
 * Which resolver decides whether a capability may run.
 *
 * Not a maturity ladder — `none` is not "more mature" than `human`. A payment
 * over a threshold can require a person forever. The value names the resolver;
 * the decision itself is a function of the call, evaluated before `execute`.
 */
export const approvalPolicySchema = z.enum(["none", "human", "policy"]).default("none");

/**
 * One capability a process type may exercise, discriminated by what backs it.
 *
 * The union is what makes a capability checkable against the runtime's authored
 * surface: a `tool` resolves against `tools.authored`, a `dynamic` against
 * `tools.dynamic[].slug`, a `connection` against `connections[]`. The previous
 * flat shape allowed a `tool` capability with no `tool` field, and a capability
 * carrying both `tool` and `connection` at once — states that validated cleanly
 * and could never be resolved.
 *
 * `dynamic` exists because a resolver is not a tool. It produces tools per
 * session from the caller and the session's data, so a capability backed by one
 * names the resolver and is only concrete once the session resolves it.
 */
export const capabilitySchema = z.discriminatedUnion("kind", [
  z.object({
    id: z.string().min(1),
    kind: z.literal("tool"),
    tool: z.string().min(1),
    approval: approvalPolicySchema,
  }).strict(),
  z.object({
    id: z.string().min(1),
    kind: z.literal("dynamic"),
    resolver: z.string().min(1),
    approval: approvalPolicySchema,
  }).strict(),
  z.object({
    id: z.string().min(1),
    kind: z.literal("connection"),
    connection: z.string().min(1),
    approval: approvalPolicySchema,
  }).strict(),
  z.object({
    id: z.string().min(1),
    kind: z.literal("sandbox"),
    approval: approvalPolicySchema,
  }).strict(),
]);

export const cardProjectionSchema = z.object({
  title: z.string().min(1),
  objective: z.string().optional(),
});

export const stateSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  owner: z.string().min(1).optional(),
  card: cardProjectionSchema.optional(),
  capabilities: z.array(z.string()).optional(),
  accepts: z.array(z.string()).optional(),
  transitions: z.record(z.string(), z.string()).optional(),
  terminal: z.boolean().default(false),
  // Disposition a terminal state maps to on the process record. Optional: when
  // omitted the reducer infers it from the state id. Meaningless on non-terminal
  // states.
  disposition: z.enum(["completed", "cancelled", "failed"]).optional(),
});

export const subprocessSchema = z.object({
  id: z.string().min(1),
  skill: z.string().min(1),
  relation: z.enum(["child", "sibling"]).default("child"),
  start_on: z.string().min(1),
  resume_on: z.record(z.string(), z.string()).optional(),
});

export const learningSchema = z.object({
  review_on_completion: z.boolean().default(true),
  may_propose_patch: z.boolean().default(true),
  may_propose_new_skill: z.boolean().default(false),
});

export const LEARNING_DEFAULTS = {
  review_on_completion: true,
  may_propose_patch: true,
  may_propose_new_skill: false,
} as const;

export const completionSchema = z.object({
  terminal_states: z.array(z.string()).min(1),
  required_events: z.record(z.string(), z.array(z.string())).optional(),
});

export const institutionSchema = z.object({
  schema: z.literal(PROCESS_SKILL_SCHEMA_VERSION),
  id: z.string().min(1),
  title: z.string().min(1),
  version: z.string().regex(/^\d+\.\d+\.\d+$/, "Must be semver (e.g. 1.0.0)"),
  status: z.enum(["draft", "published", "deprecated"]),
  purpose: z.string().min(1),
  intake: z.object({
    schema: jsonSchemaSchema,
  }),
  output: z.object({
    schema: jsonSchemaSchema,
  }),
  roles: z.array(roleSchema).min(1),
  capabilities: z.array(capabilitySchema).default([]),
  initial_state: z.string().min(1),
  states: z.array(stateSchema).min(1),
  subprocesses: z.array(subprocessSchema).default([]),
  completion: completionSchema,
  learning: learningSchema.default(LEARNING_DEFAULTS),
  extensions: z.record(z.string(), z.unknown()).default({}),
});

export const processSkillFrontmatterSchema = z.object({
  description: z.string().min(1),
  institution: institutionSchema,
});

export const processYamlSchema = institutionSchema;

export type ProcessSkillFrontmatter = z.infer<typeof processSkillFrontmatterSchema>;
export type ProcessYaml = z.infer<typeof processYamlSchema>;
export type Institution = z.infer<typeof institutionSchema>;
export type ProcessState = z.infer<typeof stateSchema>;
export type ProcessRole = z.infer<typeof roleSchema>;
export type ProcessCapability = z.infer<typeof capabilitySchema>;
export type ProcessSubprocess = z.infer<typeof subprocessSchema>;
export type ProcessCompletion = z.infer<typeof completionSchema>;
export type ProcessLearning = z.infer<typeof learningSchema>;

export interface ParsedProcessSkill {
  frontmatter: ProcessSkillFrontmatter;
  body: string;
  raw: string;
  hash: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  skill?: ParsedProcessSkill;
}
