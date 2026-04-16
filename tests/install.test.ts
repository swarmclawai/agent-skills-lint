import { describe, it, expect } from "vitest";
import path from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import { promises as fs } from "node:fs";
import { install } from "../src/install.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, "fixtures");

describe("install", () => {
  it("installs a skill file as a bundle under <name>/SKILL.md for codex", async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "agent-skills-lint-install-"));
    const result = await install(
      path.join(fixtures, "valid", "good-skill.md"),
      { flavor: "codex", to: tmp }
    );
    expect(result.installed.length).toBe(1);
    expect(result.installed[0].destPath).toBe(path.join(tmp, "good-skill", "SKILL.md"));
    expect(result.skipped.length).toBe(0);
    const exists = await fs
      .stat(result.installed[0].destPath)
      .then(() => true)
      .catch(() => false);
    expect(exists).toBe(true);
  });

  it("installs as a flat file when --no-bundle is passed (claude flavor)", async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "agent-skills-lint-install-"));
    const result = await install(
      path.join(fixtures, "valid", "good-skill.md"),
      { flavor: "claude", to: tmp, bundle: false }
    );
    expect(result.installed.length).toBe(1);
    expect(result.installed[0].destPath).toBe(path.join(tmp, "good-skill.md"));
  });

  it("skips on collision and reports, installs on --force", async () => {
    const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "agent-skills-lint-install-"));
    const firstRun = await install(
      path.join(fixtures, "valid", "good-skill.md"),
      { flavor: "claude", to: tmp, bundle: false }
    );
    expect(firstRun.installed.length).toBe(1);

    const secondRun = await install(
      path.join(fixtures, "valid", "good-skill.md"),
      { flavor: "claude", to: tmp, bundle: false }
    );
    expect(secondRun.installed.length).toBe(0);
    expect(secondRun.skipped.length).toBe(1);
    expect(secondRun.skipped[0].reason).toBe("collision");

    const forcedRun = await install(
      path.join(fixtures, "valid", "good-skill.md"),
      { flavor: "claude", to: tmp, bundle: false, force: true }
    );
    expect(forcedRun.installed.length).toBe(1);
  });
});
