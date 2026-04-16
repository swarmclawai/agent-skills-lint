import { describe, it, expect } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadSkillFile, loadSkillsFromPath } from "../src/loader.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, "fixtures");

describe("loader", () => {
  it("loads a valid skill file", async () => {
    const result = await loadSkillFile(
      path.join(fixtures, "valid", "good-skill.md"),
      "claude"
    );
    expect("frontmatter" in result).toBe(true);
    if (!("frontmatter" in result)) return;
    expect(result.frontmatter.name).toBe("good-skill");
    expect(result.frontmatter.description.length).toBeGreaterThan(0);
    expect(result.body.trim().length).toBeGreaterThan(0);
  });

  it("returns an io error for a missing file", async () => {
    const result = await loadSkillFile("/definitely/does/not/exist.md", "claude");
    expect("kind" in result).toBe(true);
    if (!("kind" in result)) return;
    expect(result.kind).toBe("io");
  });

  it("returns a schema error for invalid frontmatter", async () => {
    const result = await loadSkillFile(
      path.join(fixtures, "invalid", "bad-name.md"),
      "claude"
    );
    expect("kind" in result).toBe(true);
    if (!("kind" in result)) return;
    expect(result.kind).toBe("schema");
  });

  it("walks a directory and finds only .md files for claude flavor", async () => {
    const result = await loadSkillsFromPath(
      path.join(fixtures, "valid"),
      "claude"
    );
    expect(result.skills.length).toBe(2);
    for (const s of result.skills) expect(s.path.endsWith(".md")).toBe(true);
  });

  it("walks a directory and finds only .mdc files for cursor flavor", async () => {
    const result = await loadSkillsFromPath(
      path.join(fixtures, "cursor"),
      "cursor"
    );
    expect(result.skills.length).toBe(1);
    expect(result.skills[0].path.endsWith(".mdc")).toBe(true);
  });

  it("infers the cursor skill name from filename when no name field is set", async () => {
    const result = await loadSkillFile(
      path.join(fixtures, "cursor", "example-rule.mdc"),
      "cursor"
    );
    expect("frontmatter" in result).toBe(true);
    if (!("frontmatter" in result)) return;
    expect(result.frontmatter.name).toBe("example-rule");
  });
});
