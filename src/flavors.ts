import path from "node:path";
import os from "node:os";

export type FlavorId =
  | "claude"
  | "codex"
  | "opencode"
  | "aider"
  | "copilot"
  | "gemini"
  | "cursor"
  | "claw"
  | "droid"
  | "trae"
  | "trae-cn"
  | "hermes"
  | "kiro"
  | "antigravity"
  | "generic";

export interface Flavor {
  id: FlavorId;
  label: string;
  fileExtension: string;
  skillFilename?: string;
  userInstallRoot: (home?: string) => string;
  knownFrontmatterKeys: ReadonlyArray<string>;
  requiresTrigger?: boolean;
  notes?: string;
}

export const FLAVORS: Record<FlavorId, Flavor> = {
  claude: {
    id: "claude",
    label: "Claude Code",
    fileExtension: ".md",
    userInstallRoot: (home = os.homedir()) => path.join(home, ".claude", "skills"),
    knownFrontmatterKeys: ["name", "description"],
  },
  codex: {
    id: "codex",
    label: "OpenAI Codex CLI",
    fileExtension: ".md",
    skillFilename: "SKILL.md",
    userInstallRoot: (home = os.homedir()) => path.join(home, ".agents", "skills"),
    knownFrontmatterKeys: ["name", "description", "trigger"],
    notes: "Codex also reads AGENTS.md in the project root for persistent instructions.",
  },
  opencode: {
    id: "opencode",
    label: "OpenCode",
    fileExtension: ".md",
    skillFilename: "SKILL.md",
    userInstallRoot: (home = os.homedir()) => path.join(home, ".config", "opencode", "skills"),
    knownFrontmatterKeys: ["name", "description", "trigger"],
    notes: "OpenCode reads AGENTS.md in the project root for persistent instructions.",
  },
  aider: {
    id: "aider",
    label: "Aider",
    fileExtension: ".md",
    skillFilename: "SKILL.md",
    userInstallRoot: (home = os.homedir()) => path.join(home, ".aider"),
    knownFrontmatterKeys: ["name", "description", "trigger"],
  },
  copilot: {
    id: "copilot",
    label: "GitHub Copilot / VS Code",
    fileExtension: ".md",
    skillFilename: "SKILL.md",
    userInstallRoot: (home = os.homedir()) => path.join(home, ".copilot", "skills"),
    knownFrontmatterKeys: ["name", "description", "trigger"],
    notes: "Also uses .github/copilot-instructions.md at project root.",
  },
  gemini: {
    id: "gemini",
    label: "Google Gemini CLI",
    fileExtension: ".md",
    skillFilename: "SKILL.md",
    userInstallRoot: (home = os.homedir()) => {
      if (process.platform === "win32") {
        return path.join(home, ".agents", "skills");
      }
      return path.join(home, ".gemini", "skills");
    },
    knownFrontmatterKeys: ["name", "description", "trigger"],
    notes: "Uses GEMINI.md at project root. Windows path differs from Unix.",
  },
  cursor: {
    id: "cursor",
    label: "Cursor",
    fileExtension: ".mdc",
    userInstallRoot: (_home = os.homedir()) => path.join(".cursor", "rules"),
    knownFrontmatterKeys: ["description", "globs", "alwaysApply", "name"],
    notes: "Cursor uses .mdc files under the project's .cursor/rules/. No user-level install.",
  },
  claw: {
    id: "claw",
    label: "OpenClaw",
    fileExtension: ".md",
    skillFilename: "SKILL.md",
    userInstallRoot: (home = os.homedir()) => path.join(home, ".openclaw", "skills"),
    knownFrontmatterKeys: [
      "name",
      "description",
      "trigger",
      "version",
      "metadata",
      "homepage",
      "read_when",
      "license",
    ],
  },
  droid: {
    id: "droid",
    label: "Factory Droid",
    fileExtension: ".md",
    skillFilename: "SKILL.md",
    userInstallRoot: (home = os.homedir()) => path.join(home, ".factory", "skills"),
    knownFrontmatterKeys: ["name", "description", "trigger"],
  },
  trae: {
    id: "trae",
    label: "Trae",
    fileExtension: ".md",
    skillFilename: "SKILL.md",
    userInstallRoot: (home = os.homedir()) => path.join(home, ".trae", "skills"),
    knownFrontmatterKeys: ["name", "description", "trigger"],
  },
  "trae-cn": {
    id: "trae-cn",
    label: "Trae CN",
    fileExtension: ".md",
    skillFilename: "SKILL.md",
    userInstallRoot: (home = os.homedir()) => path.join(home, ".trae-cn", "skills"),
    knownFrontmatterKeys: ["name", "description", "trigger"],
  },
  hermes: {
    id: "hermes",
    label: "Hermes",
    fileExtension: ".md",
    skillFilename: "SKILL.md",
    userInstallRoot: (home = os.homedir()) => path.join(home, ".hermes", "skills"),
    knownFrontmatterKeys: ["name", "description", "trigger"],
  },
  kiro: {
    id: "kiro",
    label: "Kiro",
    fileExtension: ".md",
    skillFilename: "SKILL.md",
    userInstallRoot: (home = os.homedir()) => path.join(home, ".kiro", "skills"),
    knownFrontmatterKeys: ["name", "description"],
    notes: "Kiro skills do not use the trigger field.",
  },
  antigravity: {
    id: "antigravity",
    label: "Antigravity",
    fileExtension: ".md",
    skillFilename: "SKILL.md",
    userInstallRoot: (home = os.homedir()) => path.join(home, ".agent", "skills"),
    knownFrontmatterKeys: ["name", "description", "trigger"],
  },
  generic: {
    id: "generic",
    label: "Generic (any markdown with frontmatter)",
    fileExtension: ".md",
    userInstallRoot: (home = os.homedir()) => path.join(home, ".agent-skills"),
    knownFrontmatterKeys: ["name", "description"],
  },
};

export function getFlavor(id: FlavorId): Flavor {
  return FLAVORS[id];
}

export function allFlavorIds(): FlavorId[] {
  return Object.keys(FLAVORS) as FlavorId[];
}

// Detect a flavor from a filesystem path by inspecting directory conventions.
// Returns "generic" if nothing matches.
export function detectFlavorFromPath(p: string): FlavorId {
  const normalized = p.replace(/\\/g, "/");
  if (normalized.endsWith(".mdc") || normalized.includes("/.cursor/rules/")) return "cursor";
  if (normalized.includes("/.claude/skills/")) return "claude";
  if (normalized.includes("/.agents/skills/")) return "codex";
  if (normalized.includes("/.config/opencode/skills/")) return "opencode";
  if (normalized.includes("/.aider/")) return "aider";
  if (normalized.includes("/.copilot/skills/")) return "copilot";
  if (normalized.includes("/.gemini/skills/")) return "gemini";
  if (normalized.includes("/.openclaw/skills/")) return "claw";
  if (normalized.includes("/.factory/skills/")) return "droid";
  if (normalized.includes("/.trae-cn/skills/")) return "trae-cn";
  if (normalized.includes("/.trae/skills/")) return "trae";
  if (normalized.includes("/.hermes/skills/")) return "hermes";
  if (normalized.includes("/.kiro/skills/")) return "kiro";
  if (normalized.includes("/.agent/skills/")) return "antigravity";
  return "generic";
}
