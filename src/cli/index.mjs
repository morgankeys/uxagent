// The launcher: finds the command and runs the right copy of its script.
//
// `setup` always runs from the package. Every other command is the script of a skill
// (agents/manifest.json names it as the skill's `command`). In a project, the copy under
// `.uxagent/scripts/<skill name>/` is the one that runs; the package's own copy runs only
// when the project has none, and says so. A script exports `cli(argv)` and returns an exit
// code.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { STATE_DIR } from '../config/defaults.mjs';
import { ConfigError, findRoot } from '../config/load.mjs';
import { missingMessage, missingPackages } from '../setup/packages.mjs';
import { VERSION, hasScript, readManifest, scriptEntry } from '../setup/reference.mjs';
import { updateNotice } from './notice.mjs';

const SETUP = {
  name: 'setup',
  summary: 'Set uxagent up in this folder, or update it. --check reports what would change, --status shows setup progress, --reset <file> puts a copied file back. `setup --help` lists every option.',
};

// Every command, in the order the manifest lists the skills: { name, summary, skill }.
// `skill` is the manifest entry whose script the command runs; `setup` has none.
export function commands(manifest = readManifest()) {
  const scripts = manifest.skills
    .filter((skill) => skill.command && skill.command !== SETUP.name && hasScript(skill.name))
    .map((skill) => ({ name: skill.command, summary: skill.summary ?? '', skill }));
  return [SETUP, ...scripts];
}

function usage(list) {
  const lines = ['Usage: npx uxagent <command> [options]', ''];
  const width = Math.max(...list.map((c) => c.name.length));
  for (const { name, summary } of list) lines.push(`  ${name.padEnd(width)}  ${summary}`);
  lines.push('', '  --version  Print the installed version.');
  return lines.join('\n');
}

// Which copy of a script runs for someone standing in `cwd`.
//   { file, root, own }  `own` is true for the project's copy
export function locateScript(skillName, cwd = process.cwd()) {
  const root = findRoot(cwd);
  const own = root && path.join(root, STATE_DIR, 'scripts', skillName, 'index.mjs');
  if (own && fs.existsSync(own)) return { file: own, root, own: true };
  return { file: scriptEntry(skillName), root, own: false };
}

async function runScript(command, argv, { cwd, error }) {
  const { skill } = command;
  const { file, root, own } = locateScript(skill.name, cwd);
  if (root && !own) {
    error(`uxagent: this project has no copy of this script (${STATE_DIR}/scripts/${skill.name}/), so the one inside the uxagent package is running. \`npx uxagent setup\` copies it in.`);
  }
  // The script's packages belong to the project. Say which are missing before Node does.
  const missing = missingPackages(path.dirname(file), [skill], { self: own });
  if (missing.length) {
    error(missingMessage(root ?? cwd, command.name, missing));
    return 2;
  }
  let mod;
  try {
    mod = await import(pathToFileURL(file).href);
  } catch (err) {
    if (own && err instanceof SyntaxError) {
      // A file of the project's copy does not parse. After an update, the usual cause is a
      // conflict that is still marked in it.
      error(`uxagent ${command.name}: the script in ${STATE_DIR}/scripts/${skill.name}/ could not load.`);
      error(String(err.stack ?? err).split('\n    at ')[0]);
      error('  If a file there has conflict markers from an update (`<<<<<<<`, `=======`, `>>>>>>>`), settle them: `npx uxagent setup --check` lists the files.');
      return 2;
    }
    if (err?.code !== 'ERR_MODULE_NOT_FOUND') throw err;
    error(`uxagent ${command.name}: the script could not load. ${err.message}`);
    error(`  If a package is missing, add it to the project as a dev dependency. If a file of the script is missing, \`npx uxagent setup --reset ${STATE_DIR}/scripts/${skill.name}\` puts the script back.`);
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
    if (command === SETUP) return await (await import('../setup/index.mjs')).cli(rest, { cwd });
    // Before the command runs, and on stderr, so it never mixes with what the command prints.
    const notice = await updateNotice(cwd);
    if (notice) error(notice);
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
