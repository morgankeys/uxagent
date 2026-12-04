// The launcher: finds the command and runs its script.
//
// `setup`, `update`, and `customize` always run from the package (src/setup/): they are
// what installs, updates, and customizes everything else, so a project cannot have its
// own version of them. Every other command is the script of a skill (agents/manifest.json
// names it as the skill's `command`), and runs from the package too, in
// `scripts/<skill name>/`, unless the project has customized it: then the project's
// version in `.uxagent/customizations/scripts/<skill name>/` runs. A script exports
// `cli(argv)` and returns an exit code.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CUSTOM_DIR } from '../config/defaults.mjs';
import { ConfigError, findRoot } from '../config/load.mjs';
import { findPackage, missingMessage, missingPackages, selfPackage } from '../setup/packages.mjs';
import { VERSION, hasScript, readManifest, scriptEntry } from '../setup/reference.mjs';
import { updateNotice } from './notice.mjs';

// The commands that are part of the package itself: name -> the module that runs it.
const BUILT_IN = {
  setup: {
    module: '../setup/index.mjs',
    summary: 'Set uxagent up in this folder, or bring its skills and docs up to date after uxagent was updated. --check reports what would change, --status shows setup progress, --reset <file> puts a file back. `setup --help` lists every option.',
  },
  update: {
    module: '../setup/update.mjs',
    summary: 'Update uxagent: install the newest version with the project\'s package manager (asks first), run setup, and say which of this project\'s customizations uxagent changed.',
  },
  customize: {
    module: '../setup/customize.mjs',
    summary: 'Make a script or a skill this project\'s own: `customize scripts/<name>` or `customize skills/<name>`. With no name, lists the customizations. --changes, --compare, --take <file>, and --remove look after one.',
  },
};

// Every command: the built-in ones, then one per skill with a script, in the order the
// manifest lists the skills: { name, summary, skill }. `skill` is the manifest entry
// whose script the command runs; a built-in command has `module` instead.
export function commands(manifest = readManifest()) {
  const builtIn = Object.entries(BUILT_IN).map(([name, { module, summary }]) => ({ name, summary, module }));
  const scripts = manifest.skills
    .filter((skill) => skill.command && !(skill.command in BUILT_IN) && hasScript(skill.name))
    .map((skill) => ({ name: skill.command, summary: skill.summary ?? '', skill }));
  return [...builtIn, ...scripts];
}

function usage(list) {
  const lines = ['Usage: npx uxagent <command> [options]', ''];
  const width = Math.max(...list.map((c) => c.name.length));
  for (const { name, summary } of list) lines.push(`  ${name.padEnd(width)}  ${summary}`);
  lines.push('', '  --version  Print the installed version.');
  return lines.join('\n');
}

// Which version of a script runs for someone standing in `cwd`.
//   { file, root, own }  `own` is true for the project's customized version
export function locateScript(skillName, cwd = process.cwd()) {
  const root = findRoot(cwd);
  const own = root && path.join(root, CUSTOM_DIR, 'scripts', skillName, 'index.mjs');
  if (own && fs.existsSync(own)) return { file: own, root, own: true };
  return { file: scriptEntry(skillName), root, own: false };
}

async function runScript(command, argv, { cwd, error }) {
  const { skill } = command;
  const { file, root, own } = locateScript(skill.name, cwd);
  const folder = `${CUSTOM_DIR}/scripts/${skill.name}/`;
  // The script's packages belong to the project. Say which are missing before Node does.
  // A customized script imports uxagent itself from the project. The package's script
  // does not, but the packages it is missing can only reach it through the project's
  // `node_modules`, so then uxagent has to be installed there as well.
  const missing = missingPackages(path.dirname(file), [skill], { self: own });
  if (!own && missing.length && !findPackage(root ?? cwd, selfPackage().name)) missing.unshift(selfPackage([skill]));
  if (missing.length) {
    error(missingMessage(root ?? cwd, command.name, missing));
    return 2;
  }
  let mod;
  try {
    mod = await import(pathToFileURL(file).href);
  } catch (err) {
    const broken = err instanceof SyntaxError || err?.code === 'ERR_MODULE_NOT_FOUND';
    if (!broken) throw err;
    error(`uxagent ${command.name}: the script could not load${own ? `. It is this project's customized version, in ${folder}` : ''}.`);
    error(String(err.stack ?? err).split('\n    at ')[0]);
    error(own
      ? `  If a package is missing, add it to the project as a dev dependency. To go back to uxagent's own script: \`npx uxagent customize scripts/${skill.name} --remove\`.`
      : '  If a package is missing, add it to the project as a dev dependency. If a file of the script is missing, install uxagent again.');
    return 2;
  }
  return (await mod.cli(argv)) ?? 0;
}

export async function main(argv, { cwd = process.cwd(), log = console.log, error = console.error } = {}) {
  const [name, ...rest] = argv;
  const list = commands();
  if (!name || name === 'help' || name === '--help' || name === '-h') {
    log(usage(list));
    return name ? 0 : 1;
  }
  if (name === '--version' || name === '-v') {
    log(VERSION);
    return 0;
  }
  const command = list.find((c) => c.name === name);
  if (!command) {
    error(`uxagent: unknown command \`${name}\`.\n\n${usage(list)}`);
    return 1;
  }
  try {
    // `setup` and `update` are what the notice asks for, so they do not get it.
    if (command.module && command.name !== 'customize') return await (await import(command.module)).cli(rest, { cwd });
    // Before the command runs, and on stderr, so it never mixes with what the command prints.
    const notice = await updateNotice(cwd);
    if (notice) error(notice);
    if (command.module) return await (await import(command.module)).cli(rest, { cwd });
    return await runScript(command, rest, { cwd, error });
  } catch (err) {
    // A project's script throws the ConfigError of the uxagent it imports, which is another
    // copy of the class when the launcher runs from somewhere else.
    if (err instanceof ConfigError || err?.constructor?.name === 'ConfigError') {
      error(`uxagent ${name}: ${err.message}`);
      return 2;
    }
    throw err;
  }
}
