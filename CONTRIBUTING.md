# Contributing

Thanks for helping improve `agent-skills-lint`. The goal is **one tool that validates and installs skills across every agent ecosystem** — so contributions land best when they respect the flavor-per-agent design.

## Local dev

```bash
pnpm install
pnpm run build        # compile TS to dist/
pnpm run test         # vitest run
pnpm run typecheck    # tsc --noEmit
```

## Adding a new agent flavor

1. Add the entry to `src/flavors.ts` with:
   - `id`, `label`
   - `fileExtension` (include the leading dot)
   - `skillFilename` if the agent expects `<dest>/<name>/SKILL.md` bundle style
   - `userInstallRoot(home)` — return the default install path
   - `knownFrontmatterKeys` — every frontmatter key the agent accepts without warning
   - `notes` (optional) — anything a user needs to know
2. Add a path-detection case in `detectFlavorFromPath`.
3. If the flavor needs a different frontmatter schema (like Cursor does), extend `src/schema.ts` and branch in `src/loader.ts#parseFrontmatter`.
4. Add tests in `tests/flavors.test.ts` and add fixtures if needed.
5. Update the README "Supported agents" table.

## Adding a new lint rule

1. Add it in `src/lint.ts#runRules` or `detectNameCollisions`.
2. Use a stable, kebab-case rule ID (`description-too-long`, not `descToLong`).
3. Pick severity conservatively — default to `warning`; upgrade to `error` under `--strict`.
4. Write a fixture and a test.
5. Document the rule in `AGENTS.md`.

## Style

- No new runtime dependencies without a reason.
- Stderr for logs, stdout for data. Don't cross the streams.
- Every new command must support `--json` and update the `help-agents` catalog.
- Keep the CLI non-interactive. Add `--interactive` only if there's a real human-driven use case.

## Reporting a bug

Please include:

- What flavor you were targeting
- The first few lines of the offending skill's frontmatter (redacted if needed)
- The command you ran and the full stderr/stdout output

## Commit style

Short present-tense summaries. Reference the affected flavor or subsystem when relevant:

```
lint: warn on empty skill body
flavors: add windsurf
install: bundle-style for codex
```
