import { describe, it, expect } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generateIndex, writeIndex } from "../src/index-gen.js";
import { promises as fs } from "node:fs";
import os from "node:os";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, "fixtures");

describe("index-gen", () => {
  it("generates markdown with one entry per skill, sorted by name", async () => {
    const result = await generateIndex({
      dir: path.join(fixtures, "valid"),
      flavor: "claude",
    });
    expect(result.entries.length).toBe(2);
    expect(result.entries[0].name).toBe("another-skill");
    expect(result.entries[1].name).toBe("good-skill");
    expect(result.markdown).toContain("# Skills Index");
    expect(result.markdown).toContain("- [another-skill](another-skill.md)");
    expect(result.markdown).toContain("- [good-skill](good-skill.md)");
  });

  it("writes the index to disk", async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "agent-skills-lint-test-"));
    const { path: out, entries } = await writeIndex({
      dir: path.join(fixtures, "valid"),
      flavor: "claude",
      to: path.join(tmp, "INDEX.md"),
    });
    expect(entries.length).toBe(2);
    const content = await fs.readFile(out, "utf8");
    expect(content).toContain("# Skills Index");
  });

  it("trims long descriptions in the markdown output", async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "agent-skills-lint-test-"));
    const longDesc = "x".repeat(400);
    const skillPath = path.join(tmp, "long-skill.md");
    await fs.writeFile(
      skillPath,
      `---\nname: long-skill\ndescription: "${longDesc}"\n---\n\nbody\n`,
      "utf8"
    );
    const { markdown } = await generateIndex({ dir: tmp, flavor: "claude" });
    const descLine = markdown.split("\n").find((l) => l.startsWith("- [long-skill]"));
    expect(descLine).toBeDefined();
    expect(descLine!.length).toBeLessThan(300);
  });
});
