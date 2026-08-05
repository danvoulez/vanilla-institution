import { createHash } from "node:crypto";
import * as yaml from "js-yaml";
import { promises as fs, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  processSkillFrontmatterSchema,
  processYamlSchema,
  type ParsedProcessSkill,
  type ProcessYaml,
} from "~~/shared/schemas/process-skill";

const FRONTMATTER_RE = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/;

/**
 * A Skill id is also a directory name. Constrain it to lowercase kebab-case so
 * it can never escape the skills directory via `..` or an absolute path.
 */
export const SKILL_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function assertSafeSkillId(skillId: string): string {
  if (!SKILL_ID_RE.test(skillId)) {
    throw new Error(`Invalid skill id "${skillId}" — must be lowercase kebab-case`);
  }
  return skillId;
}

export function parseFrontmatter(raw: string): { yaml: string; body: string } | null {
  const match = raw.match(FRONTMATTER_RE);
  if (!match) return null;
  return { yaml: match[1] ?? "", body: match[2] ?? "" };
}

export interface ProcessSkillFiles {
  skillMarkdown: string;
  processYaml: string;
}

export async function readProcessSkillFiles(skillDir: string): Promise<ProcessSkillFiles> {
  const skillMarkdown = await fs.readFile(join(skillDir, "SKILL.md"), "utf-8");
  const processYaml = await fs.readFile(join(skillDir, "process.yaml"), "utf-8");
  return { skillMarkdown, processYaml };
}

export function parseProcessSkill(skillMarkdown: string, processYaml: string): ParsedProcessSkill {
  const parsed = parseFrontmatter(skillMarkdown);
  if (!parsed) {
    throw new Error("SKILL.md must start with YAML frontmatter (--- ... ---)");
  }

  // Parse Eve-native frontmatter (just description)
  const skillYamlData = yaml.load(parsed.yaml) as Record<string, unknown> | null;
  if (!skillYamlData || typeof skillYamlData !== "object") {
    throw new Error("SKILL.md frontmatter is empty or invalid");
  }

  // Parse process.yaml (the institution contract)
  const instData = yaml.load(processYaml) as Record<string, unknown> | null;
  if (!instData || typeof instData !== "object") {
    throw new Error("process.yaml is empty or invalid");
  }

  // Combine: description from SKILL.md, institution from process.yaml
  const combined = {
    description: skillYamlData.description as string,
    institution: instData,
  };

  if (typeof skillYamlData.description !== "string" || skillYamlData.description.trim() === "") {
    throw new Error("SKILL.md frontmatter must declare a non-empty `description`");
  }

  const frontmatter = processSkillFrontmatterSchema.parse(combined);
  const hash = createHash("sha256")
    .update(skillMarkdown)
    .update("\n---PROCESS-YAML---\n")
    .update(processYaml)
    .digest("hex");

  return {
    frontmatter,
    body: parsed.body,
    raw: skillMarkdown,
    hash,
  };
}

export function parseProcessYaml(processYaml: string): ProcessYaml {
  const data = yaml.load(processYaml) as Record<string, unknown> | null;
  if (!data || typeof data !== "object") {
    throw new Error("process.yaml is empty or invalid");
  }
  return processYamlSchema.parse(data);
}

export function parseProcessSkillSafe(raw: string): { success: true; skill: ParsedProcessSkill } | { success: false; error: string } {
  // Legacy: if raw contains both frontmatter and institution block, parse as single file
  // This is used when the skillSnapshot is stored as a combined string
  try {
    const parsed = parseFrontmatter(raw);
    if (!parsed) {
      return { success: false, error: "SKILL.md must start with YAML frontmatter" };
    }

    const skillYamlData = yaml.load(parsed.yaml) as Record<string, unknown> | null;
    if (!skillYamlData) {
      return { success: false, error: "Invalid YAML frontmatter" };
    }

    // Check if institution is in the SKILL.md frontmatter (legacy combined format)
    if (skillYamlData.institution) {
      const frontmatter = processSkillFrontmatterSchema.parse(skillYamlData);
      const hash = createHash("sha256").update(raw).digest("hex");
      return { success: true, skill: { frontmatter, body: parsed.body, raw, hash } };
    }

    // Otherwise, check if raw is a combined snapshot format (SKILL.md + ---PROCESS-YAML--- + process.yaml)
    const separator = "\n---PROCESS-YAML---\n";
    const sepIdx = raw.indexOf(separator);
    if (sepIdx !== -1) {
      const skillMd = raw.slice(0, sepIdx);
      const procYaml = raw.slice(sepIdx + separator.length);
      const skill = parseProcessSkill(skillMd, procYaml);
      return { success: true, skill };
    }

    return { success: false, error: "No institution block found in frontmatter or process.yaml separator" };
  }
  catch (e) {
    return { success: false, error: e instanceof Error ? e.message : String(e) };
  }
}

// Create a combined snapshot string for storage in the database
export function createSkillSnapshot(skillMarkdown: string, processYaml: string): string {
  return `${skillMarkdown}\n---PROCESS-YAML---\n${processYaml}`;
}

// Resolve agent/skills/ relative to the process cwd. The Nuxt server and the Eve
// service can run from different working directories, so probe a few levels up.
let cachedSkillsDir: string | null = null;
export function getSkillsDir(): string {
  if (cachedSkillsDir) return cachedSkillsDir;
  const cwd = process.cwd();
  const candidates = [
    join(cwd, "agent", "skills"),
    join(cwd, "..", "agent", "skills"),
    join(cwd, "..", "..", "agent", "skills"),
  ];
  cachedSkillsDir = candidates.find(candidate => existsSync(candidate))
    ?? join(cwd, "agent", "skills");
  return cachedSkillsDir;
}

/**
 * Resolve the directory for a Skill id, rejecting anything that would escape the
 * skills root.
 */
export function resolveSkillDir(skillId: string): string {
  assertSafeSkillId(skillId);
  const skillsDir = resolve(getSkillsDir());
  const skillDir = resolve(join(skillsDir, skillId));
  if (skillDir !== join(skillsDir, skillId)) {
    throw new Error(`Invalid skill id "${skillId}"`);
  }
  return skillDir;
}

// Read a skill from the filesystem by skillId
export async function readProcessSkill(skillId: string): Promise<ParsedProcessSkill> {
  const files = await readProcessSkillFiles(resolveSkillDir(skillId));
  return parseProcessSkill(files.skillMarkdown, files.processYaml);
}

export async function readProcessSkillSafe(skillId: string): Promise<{ success: true; skill: ParsedProcessSkill } | { success: false; error: string }> {
  try {
    const skill = await readProcessSkill(skillId);
    return { success: true, skill };
  }
  catch (e) {
    return { success: false, error: e instanceof Error ? e.message : String(e) };
  }
}
