import { promises as fs } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import {
  skillFrontmatterSchema,
  cursorFrontmatterSchema,
  SKILL_NAME_PATTERN,
  type LoadedSkill,
} from "./schema.js";
import { getFlavor, type Flavor, type FlavorId } from "./flavors.js";

export interface LoadError {
  path: string;
  kind: "io" | "parse" | "schema";
  message: string;
}

export interface LoadResult {
  skills: LoadedSkill[];
  errors: LoadError[];
}

export async function loadSkillFile(
  filePath: string,
  flavorId: FlavorId = "claude"
): Promise<LoadedSkill | LoadError> {
  let raw: string;
  try {
    raw = await fs.readFile(filePath, "utf8");
  } catch (err) {
    return {
      path: filePath,
      kind: "io",
      message: err instanceof Error ? err.message : String(err),
    };
  }

  let parsed: matter.GrayMatterFile<string>;
  try {
    parsed = matter(raw);
  } catch (err) {
    return {
      path: filePath,
      kind: "parse",
      message: err instanceof Error ? err.message : String(err),
    };
  }

  return parseFrontmatter(filePath, parsed, getFlavor(flavorId));
}

function parseFrontmatter(
  filePath: string,
  parsed: matter.GrayMatterFile<string>,
  flavor: Flavor
): LoadedSkill | LoadError {
  if (flavor.id === "cursor") {
    const result = cursorFrontmatterSchema.safeParse(parsed.data);
    if (!result.success) {
      const first = result.error.issues[0];
      return schemaError(filePath, first.path.join("."), first.message);
    }
    const inferredName = (result.data.name ?? inferNameFromFilename(filePath)).trim();
    if (!SKILL_NAME_PATTERN.test(inferredName)) {
      return schemaError(
        filePath,
        "name",
        `resolved name '${inferredName}' is not kebab-case (rename the file or add a 'name' field)`
      );
    }
    return {
      path: filePath,
      frontmatter: {
        name: inferredName,
        description: result.data.description,
      },
      rawFrontmatter: parsed.data as Record<string, unknown>,
      body: parsed.content,
    };
  }

  const result = skillFrontmatterSchema.safeParse(parsed.data);
  if (!result.success) {
    const first = result.error.issues[0];
    return schemaError(filePath, first.path.join(".") || "frontmatter", first.message);
  }

  return {
    path: filePath,
    frontmatter: result.data,
    rawFrontmatter: parsed.data as Record<string, unknown>,
    body: parsed.content,
  };
}

function schemaError(filePath: string, field: string, message: string): LoadError {
  return {
    path: filePath,
    kind: "schema",
    message: `${field}: ${message}`,
  };
}

function inferNameFromFilename(filePath: string): string {
  const base = path.basename(filePath);
  const withoutExt = base.replace(/\.(md|mdc)$/i, "");
  return withoutExt.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
}

export async function loadSkillsFromPath(
  target: string,
  flavorId: FlavorId = "claude"
): Promise<LoadResult> {
  const stat = await fs.stat(target).catch(() => null);
  if (!stat) {
    return {
      skills: [],
      errors: [{ path: target, kind: "io", message: "path does not exist" }],
    };
  }

  const flavor = getFlavor(flavorId);
  const files = stat.isDirectory() ? await findSkillFiles(target, flavor) : [target];
  const results = await Promise.all(files.map((f) => loadSkillFile(f, flavorId)));

  const skills: LoadedSkill[] = [];
  const errors: LoadError[] = [];
  for (const r of results) {
    if ("kind" in r) errors.push(r);
    else skills.push(r);
  }
  return { skills, errors };
}

async function findSkillFiles(dir: string, flavor: Flavor): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const out: string[] = [];
  const wantExt = flavor.fileExtension.toLowerCase();
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
      out.push(...(await findSkillFiles(full, flavor)));
    } else if (entry.isFile() && entry.name.toLowerCase().endsWith(wantExt)) {
      out.push(full);
    }
  }
  return out.sort();
}
