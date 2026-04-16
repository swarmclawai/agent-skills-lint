import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { loadSkillFile, loadSkillsFromPath } from "./loader.js";
import type { LoadedSkill } from "./schema.js";
import { getFlavor, type Flavor, type FlavorId } from "./flavors.js";

export interface InstallOptions {
  flavor?: FlavorId;
  to?: string;
  force?: boolean;
  bundle?: boolean;
}

export interface InstallRecord {
  sourcePath: string;
  destPath: string;
  name: string;
}

export interface InstallSkipRecord {
  sourcePath: string;
  reason: "collision" | "invalid" | "load-failed";
  detail: string;
}

export interface InstallResult {
  flavor: FlavorId;
  destRoot: string;
  installed: InstallRecord[];
  skipped: InstallSkipRecord[];
}

export function defaultInstallRoot(flavorId: FlavorId = "claude"): string {
  return getFlavor(flavorId).userInstallRoot();
}

export async function install(
  source: string,
  opts: InstallOptions = {}
): Promise<InstallResult> {
  const flavorId = opts.flavor ?? "claude";
  const flavor = getFlavor(flavorId);
  const destRoot = path.resolve(opts.to ?? flavor.userInstallRoot());
  await fs.mkdir(destRoot, { recursive: true });

  const resolved = await resolveSource(source, flavorId);
  const installed: InstallRecord[] = [];
  const skipped: InstallSkipRecord[] = [];

  const useBundle = opts.bundle ?? Boolean(flavor.skillFilename);

  for (const skill of resolved.skills) {
    const { destPath, destParent } = pickDestPath(destRoot, skill, flavor, useBundle);

    if (!opts.force) {
      const existing = await fs.stat(destPath).catch(() => null);
      if (existing) {
        skipped.push({
          sourcePath: skill.path,
          reason: "collision",
          detail: `'${path.relative(destRoot, destPath)}' already exists; re-run with --force to overwrite`,
        });
        continue;
      }
    }

    await fs.mkdir(destParent, { recursive: true });
    const raw = await fs.readFile(skill.path, "utf8");
    await fs.writeFile(destPath, raw, "utf8");
    installed.push({
      sourcePath: skill.path,
      destPath,
      name: skill.frontmatter.name,
    });
  }

  for (const err of resolved.errors) {
    skipped.push({
      sourcePath: err.path,
      reason: err.kind === "io" ? "load-failed" : "invalid",
      detail: err.message,
    });
  }

  return { flavor: flavorId, destRoot, installed, skipped };
}

function pickDestPath(
  destRoot: string,
  skill: LoadedSkill,
  flavor: Flavor,
  useBundle: boolean
): { destPath: string; destParent: string } {
  if (useBundle) {
    const bundleDir = path.join(destRoot, skill.frontmatter.name);
    const filename =
      flavor.skillFilename ?? `${skill.frontmatter.name}${flavor.fileExtension}`;
    return { destPath: path.join(bundleDir, filename), destParent: bundleDir };
  }
  return {
    destPath: path.join(destRoot, `${skill.frontmatter.name}${flavor.fileExtension}`),
    destParent: destRoot,
  };
}

interface ResolvedSource {
  skills: LoadedSkill[];
  errors: { path: string; kind: string; message: string }[];
}

async function resolveSource(source: string, flavorId: FlavorId): Promise<ResolvedSource> {
  if (/^https?:\/\//i.test(source)) {
    return resolveRemoteSource(source, flavorId);
  }
  const { skills, errors } = await loadSkillsFromPath(path.resolve(source), flavorId);
  return { skills, errors };
}

async function resolveRemoteSource(url: string, flavorId: FlavorId): Promise<ResolvedSource> {
  const res = await fetch(url);
  if (!res.ok) {
    return {
      skills: [],
      errors: [{ path: url, kind: "io", message: `HTTP ${res.status} fetching ${url}` }],
    };
  }
  const body = await res.text();

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "agent-skills-lint-"));
  const ext = getFlavor(flavorId).fileExtension;
  const tmpFile = path.join(
    tmpDir,
    path.basename(new URL(url).pathname) || `skill${ext}`
  );
  await fs.writeFile(tmpFile, body, "utf8");

  const loaded = await loadSkillFile(tmpFile, flavorId);
  if ("kind" in loaded) {
    return {
      skills: [],
      errors: [{ path: url, kind: loaded.kind, message: loaded.message }],
    };
  }
  return { skills: [loaded], errors: [] };
}
