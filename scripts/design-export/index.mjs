// `npx uxagent design-export`: the script for the design-export skill. One command, six targets:
// DESIGN.md and the packages for Lovable, Replit, Bolt.new, v0, and Figma Make. The launcher
// calls `cli(argv)`, which returns the exit code.
import { join, relative, resolve, sep } from "node:path";
import { loadConfig } from "uxagent/config";

// The targets, in the order they are listed and written. `where` says what a target writes.
export const TARGETS = {
  "design-md": { title: "DESIGN.md", what: "One portable file for AI Studio, Stitch, or any agent that reads a DESIGN.md" },
  lovable: { title: "Lovable", what: "Instructions, guidelines, token CSS, and a component library zip" },
  replit: { title: "Replit", what: "An agent skill and project instructions" },
  bolt: { title: "Bolt.new", what: "A project prompt, guidelines, and a component package" },
  v0: { title: "v0", what: "Import notes, guidelines, and a component registry" },
  "figma-make": { title: "Figma Make", what: "Guidelines, token CSS, and a kit package" },
};

const OPTIONS = `Options:
  --list                 List the targets and where each writes.
  --out <dir>            Write to <dir> instead of the project's export folder.
                         DESIGN.md goes in <dir>, packages in <dir>/platforms/.
  --repo <dir>           Use the project at <dir> instead of the current one.
  --components <dir>     Read the component manifest from <dir>.
  --lint                 Check the DESIGN.md that is there with Google's linter, and write
                         nothing. An export does not need it; see below.
  --self-test            Run the exporter against a throwaway project.
  -h, --help             Show this help.`;

function usage() {
  const width = Math.max(...Object.keys(TARGETS).map((id) => id.length));
  const targets = Object.entries(TARGETS).map(([id, t]) => `  ${id.padEnd(width)}  ${t.what}`).join("\n");
  return `Usage: npx uxagent design-export [targets...] [options]
           npx uxagent design-export port-report <component file>

Exports the design system to the project's export folder, with no agent involved. Name the
targets to write, or none to write all six. Unfilled guideline stubs are left out.

Targets:
${targets}

DESIGN.md is built by this command from the guidelines and tokens, in Google's DESIGN.md
format, so an export needs no linter and no network. \`--lint\` is a separate check, for when
you want a second opinion on what the file contains: it runs Google's linter (fetched with
npx) on the file and reports what it finds, such as a color role the design system lacks.

Packages hold a component library only when ports of the registry's components exist in the
project's platform-components folder. Writing those ports needs an agent: the design-export
skill. \`port-report\` prints the class names and data attributes a port must keep.

${OPTIONS}

Every export replaces what is in the export folder. To change what an export says, change
the design system and export again.

Exit codes: 0 done. 1 a package failed, or \`--lint\` found errors. 2 the command could not do
what was asked: bad options, no project, nothing to export yet, or \`--lint\` could not run.`;
}

function parseArgs(argv) {
  const opts = { targets: [], out: null, repo: null, components: null, selfTest: false, list: false, lint: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--list") opts.list = true;
    else if (arg === "--self-test") opts.selfTest = true;
    else if (arg === "--lint") opts.lint = true;
    else if (arg === "--help" || arg === "-h") opts.help = true;
    else if (arg === "--out" || arg === "--repo" || arg === "--components") {
      if (argv[i + 1] === undefined || argv[i + 1].startsWith("--")) throw new Error(`${arg} needs a value`);
      opts[arg.slice(2)] = resolve(argv[++i]);
    } else if (arg.startsWith("-")) throw new Error(`unknown option ${arg}`);
    else if (!(arg in TARGETS)) throw new Error(`unknown target ${arg}. Targets: ${Object.keys(TARGETS).join(", ")}`);
    else if (!opts.targets.includes(arg)) opts.targets.push(arg);
  }
  return opts;
}

const rel = (config, path) => relative(config.root, path).split(sep).join("/") || ".";

// Where the export goes: DESIGN.md and the folder the platform packages go in.
function destinations(config, out) {
  return out
    ? { designMd: join(out, "DESIGN.md"), platforms: join(out, "platforms") }
    : { designMd: config.abs(config.paths.designMd), platforms: config.abs(config.paths.platformExports) };
}

export async function cli(argv) {
  if (argv[0] === "port-report") {
    if (!argv[1]) {
      console.error("Usage: npx uxagent design-export port-report <component file>");
      return 2;
    }
    return (await import("./platforms/port-report.mjs")).portReport(argv[1]);
  }
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    console.error(`${err.message}\nRun \`npx uxagent design-export --help\` for the options.`);
    return 2;
  }
  if (opts.help) {
    console.log(usage());
    return 0;
  }
  if (opts.selfTest) {
    try {
      (await import("./platforms/self-test.mjs")).selfTest();
      return 0;
    } catch (err) {
      console.error(`self-test failed: ${err.message}`);
      return 1;
    }
  }
  if (opts.list) {
    let config = null;
    try {
      config = loadConfig(opts.repo ? { root: opts.repo } : {});
    } catch { /* outside a project: list without destinations */ }
    const dest = config ? destinations(config, opts.out) : null;
    for (const [id, target] of Object.entries(TARGETS)) {
      const where = dest ? rel(config, id === "design-md" ? dest.designMd : join(dest.platforms, id)) : "";
      console.log(`${id}\t${target.title}${where ? `\t${where}` : ""}`);
    }
    return 0;
  }

  const config = loadConfig(opts.repo ? { root: opts.repo } : {});
  const dest = destinations(config, opts.out);
  if (opts.lint) return lintOnly(config, dest.designMd);

  const chosen = opts.targets.length ? opts.targets : Object.keys(TARGETS);
  const wantDesignMd = chosen.includes("design-md");
  const platformIds = chosen.filter((id) => id !== "design-md");
  let code = 0;
  const next = [];

  const design = wantDesignMd ? (await import("./design-md/design-md.mjs")) : null;
  const built = design?.buildDesignMd(config);
  if (built?.empty) return nothingToExport(config);

  if (design) {
    console.log("design-md");
    design.writeDesignMd(dest.designMd, built.text);
    const name = rel(config, dest.designMd);
    console.log(`  Wrote ${name}: ${built.sections.length} section(s), ${built.tokenCount} token(s).`);
    console.log(`  Sections: ${built.sections.join(", ")}.`);
    if (built.unfilled.length) console.log(`  Left out, still stubs: ${built.unfilled.join(", ")}. Components are always left out.`);
    else console.log("  Components are always left out.");
    for (const warning of built.warnings) console.error(`  warning: ${warning}`);
    next.push(`Use ${name}: attach it in Google AI Studio or Stitch, or copy it into the project where another tool will read it.`);
    next.push(`Every export replaces ${name}. To change what it says, change the guidelines or tokens and export again; an edit to the file itself is not kept.`);
  }

  if (platformIds.length) {
    const { exportDesignSystem } = await import("./platforms/export.mjs");
    const { componentStatus } = await import("./platforms/components.mjs");
    console.log(`platforms (${platformIds.join(", ")})`);
    try {
      const result = exportDesignSystem({
        config,
        out: dest.platforms,
        componentsDir: opts.components ?? config.abs(config.paths.platformComponents),
        targets: platformIds,
      });
      const folder = rel(config, dest.platforms);
      if (result.written.length) console.log(`  Wrote ${folder}/: ${result.written.join(", ")}.`);
      if (result.failed.length) {
        console.error(`  Not written: ${result.failed.map((failure) => failure.id).join(", ")}.`);
        for (const { id, message, kept } of result.failed) {
          console.error(`  ${id}: ${message.split("\n").join("\n    ")}`);
          if (kept) console.error(`    ${folder}/${id}/ was left as it was, from an earlier export.`);
        }
        code = 1;
      }
      const status = componentStatus(config, result.ported);
      const group = (state) => status.filter((row) => row.state === state);
      if (result.written.length) console.log(`  Components in the packages: ${result.components.join(", ") || "none"}.`);
      const ready = group("ready");
      if (ready.length) console.log(`  Ready to port, not ported yet: ${ready.map((row) => `${row.name} (${row.code})`).join(", ")}.`);
      const stuck = status.filter((row) => row.state === "missing" || row.state === "no code path");
      if (stuck.length) console.log(`  Cannot be ported: ${stuck.map((row) => `${row.name} (${row.state})`).join(", ")}.`);
      for (const warning of result.warnings) console.error(`  warning: ${warning}`);
      if (result.written.length) next.push("Each package folder has a README.md with the steps for importing it into that tool.");
      if (ready.length) {
        next.push(`To add the ${ready.length} component(s) above, a React port of each has to be written and checked against its source. That needs an agent: ask it to run /design-export. Then run this command again.`);
      }
    } catch (err) {
      if (err.code === "NOTHING_TO_EXPORT") return nothingToExport(config);
      console.error(`  ${err.message}`);
      code = Math.max(code, 1);
    }
  }

  if (next.length) console.log(`\nNext:\n${next.map((line) => `  - ${line}`).join("\n")}`);
  return code;
}

function nothingToExport(config) {
  console.error(`Nothing to export yet: every guideline in ${config.paths.guidelines}/ and ${config.paths.contentGuideline} is still a stub, and there are no tokens.`);
  console.error(`Fill in a guideline, or add token exports under ${config.paths.tokens}/, then run this again.`);
  return 2;
}

async function lintOnly(config, file) {
  const design = await import("./design-md/design-md.mjs");
  const { existsSync } = await import("node:fs");
  if (!existsSync(file)) {
    console.error(`No file at ${rel(config, file)}. Write it first with: npx uxagent design-export design-md`);
    return 2;
  }
  const lint = design.lintDesignMd(config, file);
  design.printLint(config, file, lint);
  if (!lint.ran) return 2;
  return lint.problems.length || lint.summary.errors > 0 ? 1 : 0;
}
