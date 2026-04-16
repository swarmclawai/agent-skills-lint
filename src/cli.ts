#!/usr/bin/env node
import path from "node:path";
import process from "node:process";
import { Command, InvalidArgumentError } from "commander";
import { lint } from "./lint.js";
import { install, defaultInstallRoot } from "./install.js";
import { writeIndex, generateIndex } from "./index-gen.js";
import { detectCollisions } from "./collisions.js";
import { allFlavorIds, FLAVORS, type FlavorId } from "./flavors.js";

const PKG_VERSION = "0.1.0";

const OK = 0;
const USER_ERROR = 1;
const INTERNAL_ERROR = 2;

interface GlobalFlags {
  json?: boolean;
  quiet?: boolean;
  verbose?: boolean;
  cwd?: string;
  flavor?: FlavorId;
}

function parseFlavor(value: string): FlavorId {
  const allowed = allFlavorIds();
  if (!allowed.includes(value as FlavorId)) {
    throw new InvalidArgumentError(
      `unknown flavor '${value}'. Choose one of: ${allowed.join(", ")}`
    );
  }
  return value as FlavorId;
}

function successJson(data: unknown): void {
  process.stdout.write(JSON.stringify({ ok: true, data }) + "\n");
}

function errorJson(code: string, message: string, hint?: string): void {
  process.stdout.write(
    JSON.stringify({ ok: false, error: { code, message, ...(hint ? { hint } : {}) } }) + "\n"
  );
}

function log(msg: string, flags: GlobalFlags): void {
  if (flags.quiet) return;
  process.stderr.write(msg + "\n");
}

function resolveCwd(flags: GlobalFlags): string {
  return flags.cwd ? path.resolve(flags.cwd) : process.cwd();
}

function resolveArg(arg: string, flags: GlobalFlags): string {
  if (path.isAbsolute(arg)) return arg;
  return path.resolve(resolveCwd(flags), arg);
}

function mergeFlags(cmd: Command): GlobalFlags {
  let current: Command | null = cmd;
  const merged: Record<string, unknown> = {};
  while (current) {
    Object.assign(merged, current.opts());
    current = current.parent;
  }
  return merged as GlobalFlags;
}

function buildProgram(): Command {
  const program = new Command();
  program
    .name("agent-skills-lint")
    .description(
      "Cross-agent skill validator and installer (Claude Code, Codex, OpenCode, Aider, Copilot, Cursor, Gemini, Droid, Trae, Kiro, and more)."
    )
    .version(PKG_VERSION)
    .option("--json", "emit machine-readable JSON on stdout")
    .option("--quiet", "suppress stderr logs")
    .option("--verbose", "print verbose logs on stderr")
    .option("--cwd <path>", "override working directory for relative paths")
    .option(
      "--flavor <id>",
      `target agent flavor (${allFlavorIds().join("|")})`,
      parseFlavor
    );

  program
    .command("lint")
    .description("validate one or more skill files")
    .argument("<path>", "file or directory to lint")
    .option("--strict", "treat warnings as errors")
    .action(async (target: string, _opts, cmd: Command) => {
      const flags = mergeFlags(cmd);
      const opts = cmd.opts<{ strict?: boolean }>();
      try {
        const abs = resolveArg(target, flags);
        const result = await lint(abs, {
          strict: opts.strict,
          flavor: flags.flavor,
        });
        if (flags.json) {
          successJson(result);
        } else {
          printLintHuman(result, flags);
        }
        process.exit(result.errorCount > 0 ? USER_ERROR : OK);
      } catch (err) {
        exitInternal(err, flags);
      }
    });

  program
    .command("install")
    .description("install a skill file, directory, or URL into the agent's skills dir")
    .argument("<source>", "local file, local directory, or https URL")
    .option("--to <dir>", "override destination directory")
    .option("--force", "overwrite existing skills of the same name")
    .option("--no-bundle", "install as <name>.md instead of <name>/SKILL.md")
    .action(async (source: string, _opts, cmd: Command) => {
      const flags = mergeFlags(cmd);
      const opts = cmd.opts<{ to?: string; force?: boolean; bundle?: boolean }>();
      try {
        const resolvedSource = /^https?:\/\//i.test(source) ? source : resolveArg(source, flags);
        const result = await install(resolvedSource, {
          flavor: flags.flavor,
          to: opts.to ? resolveArg(opts.to, flags) : undefined,
          force: opts.force,
          bundle: opts.bundle,
        });
        if (flags.json) {
          successJson(result);
        } else {
          printInstallHuman(result, flags);
        }
        process.exit(result.skipped.some((s) => s.reason !== "collision") ? USER_ERROR : OK);
      } catch (err) {
        exitInternal(err, flags);
      }
    });

  program
    .command("index")
    .description("generate a markdown index of skills in a directory")
    .option("--dir <path>", "directory to scan (default: flavor's user install root)")
    .option("--to <path>", "output file path (default: <dir>/CLAUDE.md)")
    .option("--title <text>", "index title", "Skills Index")
    .option("--write", "write the file (otherwise print to stdout)")
    .action(async (_opts, cmd: Command) => {
      const flags = mergeFlags(cmd);
      const opts = cmd.opts<{
        dir?: string;
        to?: string;
        title?: string;
        write?: boolean;
      }>();
      try {
        const flavorId = flags.flavor ?? "claude";
        const dir = opts.dir ? resolveArg(opts.dir, flags) : defaultInstallRoot(flavorId);
        if (opts.write) {
          const result = await writeIndex({
            dir,
            flavor: flavorId,
            title: opts.title,
            to: opts.to ? resolveArg(opts.to, flags) : undefined,
          });
          if (flags.json) {
            successJson({ path: result.path, entries: result.entries });
          } else {
            log(`wrote ${result.entries.length} entries to ${result.path}`, flags);
          }
        } else {
          const result = await generateIndex({
            dir,
            flavor: flavorId,
            title: opts.title,
          });
          if (flags.json) {
            successJson(result);
          } else {
            process.stdout.write(result.markdown);
          }
        }
        process.exit(OK);
      } catch (err) {
        exitInternal(err, flags);
      }
    });

  program
    .command("collisions")
    .description("detect duplicate skill names in a directory")
    .option("--dir <path>", "directory to scan (default: flavor's user install root)")
    .action(async (_opts, cmd: Command) => {
      const flags = mergeFlags(cmd);
      const opts = cmd.opts<{ dir?: string }>();
      try {
        const flavorId = flags.flavor ?? "claude";
        const dir = opts.dir ? resolveArg(opts.dir, flags) : defaultInstallRoot(flavorId);
        const groups = await detectCollisions(dir, flavorId);
        if (flags.json) {
          successJson({ collisions: groups });
        } else if (groups.length === 0) {
          log("no collisions", flags);
        } else {
          for (const g of groups) {
            process.stdout.write(`${g.name}\n`);
            for (const p of g.paths) process.stdout.write(`  ${p}\n`);
          }
        }
        process.exit(groups.length === 0 ? OK : USER_ERROR);
      } catch (err) {
        exitInternal(err, flags);
      }
    });

  program
    .command("flavors")
    .description("list supported agent flavors and their install paths")
    .action((_opts, cmd: Command) => {
      const flags = mergeFlags(cmd);
      const data = allFlavorIds().map((id) => {
        const f = FLAVORS[id];
        return {
          id: f.id,
          label: f.label,
          fileExtension: f.fileExtension,
          skillFilename: f.skillFilename ?? null,
          userInstallRoot: f.userInstallRoot(),
          knownFrontmatterKeys: f.knownFrontmatterKeys,
          notes: f.notes ?? null,
        };
      });
      if (flags.json) {
        successJson({ flavors: data });
      } else {
        for (const f of data) {
          process.stdout.write(`${f.id.padEnd(12)} ${f.label} — ${f.userInstallRoot}\n`);
        }
      }
      process.exit(OK);
    });

  program
    .command("help-agents")
    .description("print machine-readable CLI catalog (for coding agents)")
    .action(() => {
      const catalog = {
        name: "agent-skills-lint",
        version: PKG_VERSION,
        globals: [
          { name: "--json", type: "boolean", description: "emit JSON on stdout" },
          { name: "--quiet", type: "boolean", description: "suppress stderr logs" },
          { name: "--verbose", type: "boolean", description: "verbose stderr logs" },
          { name: "--cwd", type: "path", description: "override working directory" },
          {
            name: "--flavor",
            type: "enum",
            values: allFlavorIds(),
            description: "target agent flavor",
          },
        ],
        commands: [
          {
            name: "lint",
            description: "validate skill files",
            args: [{ name: "path", required: true, type: "path" }],
            flags: [{ name: "--strict", type: "boolean" }],
            returns: {
              ok: "boolean",
              data: {
                flavor: "string",
                skillCount: "number",
                errorCount: "number",
                warningCount: "number",
                issues: "Issue[]",
              },
            },
            exitCodes: { 0: "no errors", 1: "lint errors found" },
          },
          {
            name: "install",
            description: "install a skill from path or URL",
            args: [{ name: "source", required: true, type: "path-or-url" }],
            flags: [
              { name: "--to", type: "path" },
              { name: "--force", type: "boolean" },
              { name: "--no-bundle", type: "boolean" },
            ],
            returns: {
              ok: "boolean",
              data: {
                flavor: "string",
                destRoot: "string",
                installed: "InstallRecord[]",
                skipped: "InstallSkipRecord[]",
              },
            },
            exitCodes: { 0: "installed cleanly", 1: "had non-collision skip reasons" },
          },
          {
            name: "index",
            description: "generate a markdown index of skills",
            args: [],
            flags: [
              { name: "--dir", type: "path" },
              { name: "--to", type: "path" },
              { name: "--title", type: "string" },
              { name: "--write", type: "boolean" },
            ],
            returns: { ok: "boolean", data: { entries: "IndexEntry[]", markdown: "string" } },
          },
          {
            name: "collisions",
            description: "find duplicate skill names",
            args: [],
            flags: [{ name: "--dir", type: "path" }],
            returns: { ok: "boolean", data: { collisions: "CollisionGroup[]" } },
            exitCodes: { 0: "no collisions", 1: "collisions found" },
          },
          {
            name: "flavors",
            description: "list supported agent flavors",
            args: [],
            flags: [],
            returns: { ok: "boolean", data: { flavors: "Flavor[]" } },
          },
        ],
      };
      process.stdout.write(JSON.stringify({ ok: true, data: catalog }) + "\n");
      process.exit(OK);
    });

  return program;
}

function printLintHuman(
  result: Awaited<ReturnType<typeof lint>>,
  flags: GlobalFlags
): void {
  for (const issue of result.issues) {
    process.stdout.write(
      `[${issue.severity}] ${issue.path} :: ${issue.rule} — ${issue.message}\n`
    );
    if (issue.hint && flags.verbose) process.stdout.write(`        hint: ${issue.hint}\n`);
  }
  log(
    `flavor=${result.flavor} skills=${result.skillCount} errors=${result.errorCount} warnings=${result.warningCount}`,
    flags
  );
}

function printInstallHuman(
  result: Awaited<ReturnType<typeof install>>,
  flags: GlobalFlags
): void {
  for (const r of result.installed) {
    process.stdout.write(`installed ${r.name} -> ${r.destPath}\n`);
  }
  for (const s of result.skipped) {
    process.stdout.write(`skipped ${s.sourcePath} [${s.reason}]: ${s.detail}\n`);
  }
  log(
    `flavor=${result.flavor} installed=${result.installed.length} skipped=${result.skipped.length}`,
    flags
  );
}

function exitInternal(err: unknown, flags: GlobalFlags): never {
  const message = err instanceof Error ? err.message : String(err);
  if (flags.json) {
    errorJson("E_INTERNAL", message);
  } else {
    process.stderr.write(`internal error: ${message}\n`);
  }
  process.exit(INTERNAL_ERROR);
}

async function main(): Promise<void> {
  const program = buildProgram();
  try {
    await program.parseAsync(process.argv);
  } catch (err) {
    const flags = program.opts<GlobalFlags>();
    if (err instanceof InvalidArgumentError) {
      if (flags.json) {
        errorJson("E_VALIDATION", err.message);
      } else {
        process.stderr.write(`error: ${err.message}\n`);
      }
      process.exit(USER_ERROR);
    }
    exitInternal(err, flags);
  }
}

main();
