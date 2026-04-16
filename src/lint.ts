import path from "node:path";
import { SKILL_NAME_PATTERN, type LoadedSkill } from "./schema.js";
import { loadSkillsFromPath, type LoadError } from "./loader.js";
import { getFlavor, type FlavorId } from "./flavors.js";

export type Severity = "error" | "warning";

export interface Issue {
  path: string;
  rule: string;
  severity: Severity;
  message: string;
  hint?: string;
}

export interface LintOptions {
  strict?: boolean;
  flavor?: FlavorId;
}

export interface LintResult {
  flavor: FlavorId;
  issues: Issue[];
  skillCount: number;
  errorCount: number;
  warningCount: number;
}

export async function lint(target: string, opts: LintOptions = {}): Promise<LintResult> {
  const flavorId = opts.flavor ?? "claude";
  const flavor = getFlavor(flavorId);
  const { skills, errors } = await loadSkillsFromPath(target, flavorId);
  const issues: Issue[] = errors.map(loadErrorToIssue);

  const knownKeys = new Set(flavor.knownFrontmatterKeys);
  for (const skill of skills) {
    issues.push(...runRules(skill, opts, knownKeys, flavor.fileExtension));
  }

  issues.push(...detectNameCollisions(skills));

  return summarize(issues, skills.length, flavorId);
}

function loadErrorToIssue(err: LoadError): Issue {
  return {
    path: err.path,
    rule: `load/${err.kind}`,
    severity: "error",
    message: err.message,
  };
}

function runRules(
  skill: LoadedSkill,
  opts: LintOptions,
  knownKeys: Set<string>,
  fileExtension: string
): Issue[] {
  const issues: Issue[] = [];

  if (skill.frontmatter.description.length < 20) {
    issues.push({
      path: skill.path,
      rule: "description-too-short",
      severity: "warning",
      message: `description is only ${skill.frontmatter.description.length} chars — agents need enough text to match this skill`,
      hint: "Aim for 40-200 chars. Describe the situation where this skill applies, not just what it does.",
    });
  }

  if (skill.frontmatter.description.length > 500) {
    issues.push({
      path: skill.path,
      rule: "description-too-long",
      severity: opts.strict ? "error" : "warning",
      message: `description is ${skill.frontmatter.description.length} chars — long descriptions dilute matcher signal`,
      hint: "Tighten to under 500 chars. Move elaboration into the skill body.",
    });
  }

  const actualBasename = path.basename(skill.path);
  const expectedBasename = `${skill.frontmatter.name}${fileExtension}`;
  const bundleBasename = "SKILL.md";
  if (actualBasename !== expectedBasename && actualBasename !== bundleBasename) {
    issues.push({
      path: skill.path,
      rule: "filename-mismatch",
      severity: "warning",
      message: `filename '${actualBasename}' does not match skill name '${skill.frontmatter.name}'`,
      hint: `rename to '${expectedBasename}' for predictable discovery, or place it at '<dir>/${skill.frontmatter.name}/SKILL.md'`,
    });
  }

  for (const key of Object.keys(skill.rawFrontmatter)) {
    if (!knownKeys.has(key)) {
      issues.push({
        path: skill.path,
        rule: "unknown-frontmatter-key",
        severity: opts.strict ? "error" : "warning",
        message: `unknown frontmatter key '${key}' for this flavor`,
        hint: `Known keys: ${Array.from(knownKeys).sort().join(", ")}. Use --flavor to target a different agent.`,
      });
    }
  }

  if (skill.body.trim().length === 0) {
    issues.push({
      path: skill.path,
      rule: "empty-body",
      severity: "warning",
      message: "skill body is empty — agents have nothing to read after matching",
      hint: "A matched skill is only useful if its body tells the agent what to do.",
    });
  }

  return issues;
}

function detectNameCollisions(skills: LoadedSkill[]): Issue[] {
  const byName = new Map<string, LoadedSkill[]>();
  for (const skill of skills) {
    const list = byName.get(skill.frontmatter.name) ?? [];
    list.push(skill);
    byName.set(skill.frontmatter.name, list);
  }

  const issues: Issue[] = [];
  for (const [name, group] of byName) {
    if (group.length < 2) continue;
    const paths = group.map((s) => s.path).join(", ");
    for (const skill of group) {
      issues.push({
        path: skill.path,
        rule: "name-collision",
        severity: "error",
        message: `skill name '${name}' is used by ${group.length} files: ${paths}`,
        hint: "Rename one of them. Agents will pick non-deterministically between colliding skills.",
      });
    }
  }

  return issues;
}

function summarize(issues: Issue[], skillCount: number, flavor: FlavorId): LintResult {
  let errorCount = 0;
  let warningCount = 0;
  for (const issue of issues) {
    if (issue.severity === "error") errorCount++;
    else warningCount++;
  }
  return { flavor, issues, skillCount, errorCount, warningCount };
}

export { SKILL_NAME_PATTERN };
