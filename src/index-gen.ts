import path from "node:path";
import { promises as fs } from "node:fs";
import { loadSkillsFromPath } from "./loader.js";
import type { LoadedSkill } from "./schema.js";
import type { FlavorId } from "./flavors.js";

export interface IndexEntry {
  name: string;
  description: string;
  path: string;
}

export interface IndexResult {
  entries: IndexEntry[];
  markdown: string;
}

export interface IndexOptions {
  dir: string;
  flavor?: FlavorId;
  title?: string;
  relativeTo?: string;
}

export async function generateIndex(opts: IndexOptions): Promise<IndexResult> {
  const { skills } = await loadSkillsFromPath(opts.dir, opts.flavor ?? "claude");
  const relRoot = path.resolve(opts.relativeTo ?? opts.dir);

  const entries: IndexEntry[] = skills
    .map((s) => ({
      name: s.frontmatter.name,
      description: s.frontmatter.description,
      path: path.relative(relRoot, s.path) || path.basename(s.path),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const title = opts.title ?? "Skills Index";
  const lines = [`# ${title}`, ""];
  for (const entry of entries) {
    lines.push(`- [${entry.name}](${entry.path}) — ${trimOneLine(entry.description)}`);
  }
  if (entries.length === 0) {
    lines.push("_No skills found._");
  }
  const markdown = lines.join("\n") + "\n";

  return { entries, markdown };
}

export async function writeIndex(
  opts: IndexOptions & { to?: string }
): Promise<{ path: string; entries: IndexEntry[] }> {
  const out = path.resolve(opts.to ?? path.join(opts.dir, "CLAUDE.md"));
  const { entries, markdown } = await generateIndex(opts);
  await fs.writeFile(out, markdown, "utf8");
  return { path: out, entries };
}

function trimOneLine(s: string): string {
  const collapsed = s.replace(/\s+/g, " ").trim();
  if (collapsed.length <= 150) return collapsed;
  return collapsed.slice(0, 147) + "...";
}

export function entriesFromSkills(skills: LoadedSkill[], relRoot: string): IndexEntry[] {
  return skills.map((s) => ({
    name: s.frontmatter.name,
    description: s.frontmatter.description,
    path: path.relative(relRoot, s.path) || path.basename(s.path),
  }));
}
