import { z } from "zod";

export const SKILL_NAME_PATTERN = /^[a-z][a-z0-9-]*[a-z0-9]$/;

// Canonical skill frontmatter. Used by every flavor except cursor.
export const skillFrontmatterSchema = z.object({
  name: z
    .string()
    .min(1, "name must not be empty")
    .regex(
      SKILL_NAME_PATTERN,
      "name must be kebab-case: lowercase, digits, and hyphens only; must start with a letter and end with a letter or digit"
    )
    .max(64, "name must be 64 characters or fewer"),
  description: z
    .string()
    .min(1, "description must not be empty")
    .max(2048, "description must be 2048 characters or fewer"),
});

export type SkillFrontmatter = z.infer<typeof skillFrontmatterSchema>;

// Cursor rules use a looser schema — `description` is the only required field,
// `name` is optional and falls back to the filename when missing.
export const cursorFrontmatterSchema = z.object({
  description: z
    .string()
    .min(1, "description must not be empty")
    .max(2048, "description must be 2048 characters or fewer"),
  name: z.string().optional(),
  globs: z.union([z.string(), z.array(z.string())]).optional(),
  alwaysApply: z.boolean().optional(),
});

export type CursorFrontmatter = z.infer<typeof cursorFrontmatterSchema>;

export interface LoadedSkill {
  path: string;
  frontmatter: SkillFrontmatter;
  rawFrontmatter: Record<string, unknown>;
  body: string;
}
