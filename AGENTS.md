# agent-skills-lint — agent-facing reference

This document is the machine-friendly spec for driving `agent-skills-lint` programmatically from a coding agent (Claude Code, Codex, Cursor, Cline, Aider, Copilot, etc.).

**Tip:** You don't need to parse this file. Run `agent-skills-lint help-agents --json` (or any other command with `--json`) and the CLI will emit the full catalog in one line of JSON.

## Global flags

| Flag | Type | Effect |
|---|---|---|
| `--json` | boolean | Print a one-line JSON envelope on stdout |
| `--quiet` | boolean | Suppress stderr logs |
| `--verbose` | boolean | Verbose logs on stderr |
| `--cwd <path>` | path | Override the working directory for relative paths |
| `--flavor <id>` | enum | One of: `claude`, `codex`, `opencode`, `aider`, `copilot`, `gemini`, `cursor`, `claw`, `droid`, `trae`, `trae-cn`, `hermes`, `kiro`, `antigravity`, `generic` |

## JSON envelope

Every command emits exactly one line of JSON on stdout when `--json` is passed.

```json
{"ok": true, "data": {...}}
```

On failure:

```json
{"ok": false, "error": {"code": "E_VALIDATION", "message": "...", "hint": "..."}}
```

Stable error codes:

- `E_VALIDATION` — bad flag, bad input, missing required arg
- `E_INTERNAL` — uncaught exception (please file an issue)

## Exit codes

- `0` — success
- `1` — user error (validation failed, lint errors found, collisions found)
- `2` — internal error

## Commands

### `lint <path>`

Validate a single skill file or a whole directory.

```json
{
  "ok": true,
  "data": {
    "flavor": "claude",
    "skillCount": 12,
    "errorCount": 0,
    "warningCount": 3,
    "issues": [
      {
        "path": "...",
        "rule": "filename-mismatch",
        "severity": "warning",
        "message": "...",
        "hint": "..."
      }
    ]
  }
}
```

Rules:

| Rule | Severity | When |
|---|---|---|
| `load/io` | error | File can't be read |
| `load/parse` | error | Frontmatter is not parseable YAML |
| `load/schema` | error | Frontmatter fails the flavor's schema (missing `name`, bad `description`, etc.) |
| `description-too-short` | warning | Description < 20 chars |
| `description-too-long` | warning (error with `--strict`) | Description > 500 chars |
| `filename-mismatch` | warning | Basename doesn't equal `<name>.<ext>` or `SKILL.md` |
| `unknown-frontmatter-key` | warning (error with `--strict`) | Key not in the flavor's known set |
| `empty-body` | warning | Skill body is empty |
| `name-collision` | error | Two or more skills share a `name` |

### `install <source>`

Copy a skill (file, directory, or HTTPS URL) into the flavor's user install root. By default, bundle-style flavors (Codex, OpenCode, etc.) install to `<dest>/<name>/SKILL.md`. Flat flavors (Claude default, Cursor) install to `<dest>/<name>.<ext>`.

Flags: `--to <dir>`, `--force`, `--no-bundle`

```json
{
  "ok": true,
  "data": {
    "flavor": "codex",
    "destRoot": "/Users/u/.agents/skills",
    "installed": [{"sourcePath": "...", "destPath": "...", "name": "..."}],
    "skipped": [{"sourcePath": "...", "reason": "collision", "detail": "..."}]
  }
}
```

Skip reasons: `collision` | `invalid` | `load-failed`.

Exit code `1` is used only when `skipped` contains a non-`collision` reason — a pure collision is expected behavior and still exits `0`.

### `index`

Generate a markdown index of every skill in a directory.

Flags: `--dir <path>` (default = flavor's user install root), `--to <path>` (default = `<dir>/CLAUDE.md`), `--title <text>`, `--write`

Without `--write`: prints the markdown on stdout.
With `--write`: writes to `<dir>/CLAUDE.md` (or `--to`).

```json
{
  "ok": true,
  "data": {
    "entries": [{"name": "...", "description": "...", "path": "..."}],
    "markdown": "# Skills Index\n..."
  }
}
```

### `collisions`

Find duplicate `name` fields across a directory. Exits `1` when any are found.

Flags: `--dir <path>` (default = flavor's user install root)

```json
{
  "ok": true,
  "data": {
    "collisions": [{"name": "foo", "paths": ["...", "..."]}]
  }
}
```

### `flavors`

List every supported agent flavor.

```json
{
  "ok": true,
  "data": {
    "flavors": [
      {
        "id": "claude",
        "label": "Claude Code",
        "fileExtension": ".md",
        "skillFilename": null,
        "userInstallRoot": "/Users/u/.claude/skills",
        "knownFrontmatterKeys": ["name", "description"],
        "notes": null
      }
    ]
  }
}
```

### `help-agents`

Returns the entire CLI catalog as JSON. Preferred discovery entry point for agents.
