// `npx uxagent create-prototype [name]`: makes a new folder and sets it up as a prototype
// workspace, so a person can go from nothing to a workspace with one command. With no
// name it sets up the folder it is run in.
//
// It is a thin wrapper around the one installer. It makes the folder, then runs
// `uxagent setup --mode prototype` there, which writes the skeleton, refuses a folder that
// has anything in the workspace's way, adds the packages, and makes the first commit. So
// this command and `setup` with the Prototype answer in a bare folder end in the same
// state, and nothing about the workspace is decided here.
//
// Script contract: exports `cli(argv)` and returns an exit code. Imports only `node:`
// built-ins and `uxagent/config`. It runs `uxagent setup` as a command,
// from the same installed package it imports those from.
//   0  done
//   1  setup could not finish (it says why)
//   2  the command could not run: bad options, the folder exists, or this is already a
//      uxagent project
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { findRoot, loadConfig } from 'uxagent/config';

const HELP = `Usage: npx uxagent create-prototype [name] [--starter <name|none>] [--starter-stack <default|none>]
                                       [--packages <add|skip>]

Makes a new folder called <name> here and sets it up as a prototype workspace: your
design system and UX content at the top, and a Code/ folder that holds one folder per
prototype. Stops if the folder already exists.

With no name, it sets up the folder you are in. That works when nothing in the folder is
where the workspace's own files go. If something is, it lists every such path and writes
nothing: it never overwrites, and never mixes a workspace into what is there.

  --starter <name|none>   Start the design system from a starter, or \`none\` to bring
                          your own. Setup asks when this is not given, and its
                          question lists the starters.
  --starter-stack <default|none>
                          How the starter's components get into code: its own stack
                          (each prototype gets it from \`stack-setup\`), or a
                          description of each. Setup asks when this is not given.
  --packages <add|skip>   uxagent and the packages its design check needs are added to
                          the workspace as development tools, with npm, which needs an
                          internet connection. \`skip\` leaves them out; it works only
                          where uxagent is already installed for the new folder.
  -h, --help              Show this help.

It leaves a git repository with the setup as its first commit, or says why it could not.

Next, inside the workspace: \`npx uxagent stack-setup\` creates the first prototype.

To try a version of uxagent that is not on npm, set UXAGENT_PACKAGE to where it is (a
tarball, a folder, or a git URL).`;

// The command that runs setup: the `uxagent` this script's own imports come from, whether
// that is the package it ships in or, for a customized script, the one the project has
// installed.
const uxagentBin = () => path.join(path.dirname(fileURLToPath(import.meta.resolve('uxagent/package.json'))), 'bin/uxagent.mjs');

// `io` is for tests: { cwd, out(line), err(line), run, input, output, interactive }.
export async function cli(argv = [], io = {}) {
  const say = io.out ?? ((line) => console.log(line));
  const warn = io.err ?? ((line) => console.error(line));
  const run = io.run ?? spawnSync;
  const cwd = path.resolve(io.cwd ?? process.cwd());
  const stop = (...lines) => {
    lines.forEach((line, i) => warn(i ? `  ${line}` : `uxagent create-prototype: ${line}`));
    return 2;
  };

  let args;
  try {
    args = parseArgs({ args: argv, allowPositionals: true, options: { packages: { type: 'string' }, starter: { type: 'string' }, 'starter-stack': { type: 'string' }, help: { type: 'boolean', short: 'h' } } });
  } catch (err) {
    return stop(`${err.message}`, 'Run `npx uxagent create-prototype --help` for the options.');
  }
  if (args.values.help) {
    say(HELP);
    return 0;
  }
  if (args.positionals.length > 1) {
    return stop(`A workspace has one name, and ${args.positionals.length} were given: ${args.positionals.join(', ')}.`, 'A name has no spaces, for example `npx uxagent create-prototype my-idea`.');
  }
  const [name] = args.positionals;
  if (name !== undefined && !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) {
    return stop(`\`${name}\` cannot be the workspace's name. It becomes a folder name, so use letters, digits, dots, dashes, and underscores, with no spaces: for example \`my-idea\`.`);
  }
  const target = name === undefined ? cwd : path.join(cwd, name);
  const shown = name === undefined ? 'this folder' : `${name}/`;

  // A workspace is never made inside another uxagent project: commands find their project
  // by looking upward, and the two would share one git history.
  const project = findRoot(cwd);
  if (project === cwd && name === undefined) {
    // Only a prototype workspace takes prototypes; a Production project is a codebase.
    const prototype = (() => {
      try {
        return loadConfig({ root: project }).mode === 'prototype';
      } catch {
        return false;
      }
    })();
    return stop(
      'uxagent is already set up in this folder, so there is nothing to create.',
      prototype
        ? 'To add a prototype to it: `npx uxagent stack-setup`. To bring it up to date: `npx uxagent setup`.'
        : 'It is set up in Production mode, around the codebase here. To bring it up to date: `npx uxagent setup`.',
      'For a separate workspace, run this from another folder, with a name: `npx uxagent create-prototype <name>`.',
    );
  }
  if (project) {
    return stop(
      `This folder is inside a uxagent project (${project}). A workspace made here would sit inside that project, so nothing was created.`,
      'For a separate workspace, run this from a folder outside that project.',
      'To add a prototype to that project instead: `npx uxagent stack-setup`.',
    );
  }
  if (name !== undefined && fs.existsSync(target)) {
    return stop(
      `${shown} already exists here, so nothing was created. Choose another name.`,
      `To set the workspace up inside that folder instead, go into it and run \`npx uxagent create-prototype\` with no name. That works when nothing in the folder is in the workspace's way.`,
    );
  }

  // The workspace runs on uxagent and the packages its design check needs. Setup adds
  // them without asking: the workspace is uxagent's to set up. `--packages skip` leaves
  // them out, for a computer that is offline.
  const packages = args.values.packages;
  if (packages !== undefined && !['add', 'skip'].includes(packages)) return stop(`\`--packages\` takes \`add\` or \`skip\`, not \`${packages}\`.`);

  if (name !== undefined) fs.mkdirSync(target);
  // A local path in UXAGENT_PACKAGE is relative to here, and setup runs in the new folder.
  const from = process.env.UXAGENT_PACKAGE;
  const env = { ...process.env, ...(from && fs.existsSync(path.resolve(cwd, from)) ? { UXAGENT_PACKAGE: path.resolve(cwd, from) } : {}) };
  // When setup has a question and cannot ask, it prints the command to run again with the
  // answers. For a new folder that is this command, not `npx uxagent setup`: the folder is
  // taken away again below, so setup would have nowhere to run. UXAGENT_RERUN_AS is an
  // internal variable that tells setup so (see `rerunCommand()` in src/setup/index.mjs).
  // With no name the folder stays, and setup's own command is the one to run in it.
  if (name !== undefined) env.UXAGENT_RERUN_AS = `npx uxagent create-prototype ${name}`;
  else delete env.UXAGENT_RERUN_AS;
  // Setup checks the starter's name, and asks when it is not given.
  const starter = args.values.starter;
  const starterStack = args.values['starter-stack'];
  const result = run(process.execPath, [uxagentBin(), 'setup', '--mode', 'prototype', ...(starter !== undefined ? ['--starter', starter] : []), ...(starterStack !== undefined ? ['--starter-stack', starterStack] : []), ...(packages ? ['--packages', packages] : [])], { cwd: target, stdio: 'inherit', env });
  const code = result.status ?? 1;

  if (code !== 0 && !fs.existsSync(path.join(target, '.uxagent/config.json'))) {
    // Setup stopped before it wrote anything. A folder made for it is taken away again.
    if (name !== undefined && fs.readdirSync(target).length === 0) {
      fs.rmdirSync(target);
      warn(`uxagent create-prototype: the workspace was not created, and ${shown} was removed again. What setup printed above says why.`);
    } else if (name !== undefined) {
      warn(`uxagent create-prototype: the workspace was not set up. What setup printed above says why. ${shown} was left as it is; delete it before trying again.`);
    }
    return code;
  }
  if (code !== 0) {
    warn(`uxagent create-prototype: the workspace is in ${shown}, but one step did not finish. What setup printed above says which, and what to run.`);
  }
  if (name !== undefined) {
    say('');
    say(`The workspace is in ${shown}. Run every command for it from inside that folder: open the folder in your editor, or in a terminal:`);
    say(`  cd ${name}`);
  }
  return code;
}
