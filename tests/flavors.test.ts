import { describe, it, expect } from "vitest";
import { allFlavorIds, getFlavor, detectFlavorFromPath, FLAVORS } from "../src/flavors.js";

describe("flavors", () => {
  it("includes all 15 known flavors", () => {
    const ids = allFlavorIds();
    expect(ids).toContain("claude");
    expect(ids).toContain("codex");
    expect(ids).toContain("opencode");
    expect(ids).toContain("aider");
    expect(ids).toContain("copilot");
    expect(ids).toContain("gemini");
    expect(ids).toContain("cursor");
    expect(ids).toContain("claw");
    expect(ids).toContain("droid");
    expect(ids).toContain("trae");
    expect(ids).toContain("trae-cn");
    expect(ids).toContain("hermes");
    expect(ids).toContain("kiro");
    expect(ids).toContain("antigravity");
    expect(ids).toContain("generic");
  });

  it("getFlavor returns a consistent object for each id", () => {
    for (const id of allFlavorIds()) {
      const f = getFlavor(id);
      expect(f.id).toBe(id);
      expect(f.label.length).toBeGreaterThan(0);
      expect(f.fileExtension.startsWith(".")).toBe(true);
      expect(f.knownFrontmatterKeys.length).toBeGreaterThan(0);
    }
  });

  it("cursor flavor uses .mdc and has globs/alwaysApply as known keys", () => {
    const f = FLAVORS.cursor;
    expect(f.fileExtension).toBe(".mdc");
    expect(f.knownFrontmatterKeys).toContain("globs");
    expect(f.knownFrontmatterKeys).toContain("alwaysApply");
  });

  it("detects flavor from known conventional paths", () => {
    expect(detectFlavorFromPath("/home/u/.claude/skills/foo/SKILL.md")).toBe("claude");
    expect(detectFlavorFromPath("/home/u/.agents/skills/foo/SKILL.md")).toBe("codex");
    expect(detectFlavorFromPath("/home/u/.config/opencode/skills/foo/SKILL.md")).toBe(
      "opencode"
    );
    expect(detectFlavorFromPath("/home/u/.openclaw/skills/foo/SKILL.md")).toBe("claw");
    expect(detectFlavorFromPath("/home/u/.factory/skills/foo/SKILL.md")).toBe("droid");
    expect(detectFlavorFromPath("/proj/.cursor/rules/foo.mdc")).toBe("cursor");
    expect(detectFlavorFromPath("foo.mdc")).toBe("cursor");
  });

  it("returns generic when no convention matches", () => {
    expect(detectFlavorFromPath("/random/unknown/path/foo.md")).toBe("generic");
  });
});
