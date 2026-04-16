export { lint } from "./lint.js";
export type { Issue, LintOptions, LintResult, Severity } from "./lint.js";

export { install, defaultInstallRoot } from "./install.js";
export type {
  InstallOptions,
  InstallResult,
  InstallRecord,
  InstallSkipRecord,
} from "./install.js";

export { generateIndex, writeIndex } from "./index-gen.js";
export type { IndexEntry, IndexOptions, IndexResult } from "./index-gen.js";

export { detectCollisions } from "./collisions.js";
export type { CollisionGroup } from "./collisions.js";

export {
  loadSkillFile,
  loadSkillsFromPath,
} from "./loader.js";
export type { LoadError, LoadResult } from "./loader.js";

export {
  skillFrontmatterSchema,
  cursorFrontmatterSchema,
  SKILL_NAME_PATTERN,
} from "./schema.js";
export type {
  SkillFrontmatter,
  CursorFrontmatter,
  LoadedSkill,
} from "./schema.js";

export {
  FLAVORS,
  getFlavor,
  allFlavorIds,
  detectFlavorFromPath,
} from "./flavors.js";
export type { Flavor, FlavorId } from "./flavors.js";
