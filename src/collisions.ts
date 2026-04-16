import { loadSkillsFromPath } from "./loader.js";
import type { FlavorId } from "./flavors.js";

export interface CollisionGroup {
  name: string;
  paths: string[];
}

export async function detectCollisions(
  dir: string,
  flavorId: FlavorId = "claude"
): Promise<CollisionGroup[]> {
  const { skills } = await loadSkillsFromPath(dir, flavorId);
  const byName = new Map<string, string[]>();
  for (const skill of skills) {
    const arr = byName.get(skill.frontmatter.name) ?? [];
    arr.push(skill.path);
    byName.set(skill.frontmatter.name, arr);
  }
  const groups: CollisionGroup[] = [];
  for (const [name, paths] of byName) {
    if (paths.length < 2) continue;
    groups.push({ name, paths: paths.sort() });
  }
  return groups.sort((a, b) => a.name.localeCompare(b.name));
}
