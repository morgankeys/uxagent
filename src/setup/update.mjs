// `npx uxagent update`: updates uxagent in a project, in the two steps an update takes.
//
//   1. Install the newest uxagent with the project's package manager. The scripts are
//      updated by that alone: they run from the package. The newest is the version npm
//      tags `latest`; for an installed pre-release it is the higher of `next` and `latest`,
//      so a pre-release moves on to the next one and, when it comes out, to the release.
//      It is never one older than the installed version.
//   2. Run setup, which rewrites the skills and docs in `.uxagent/.library/` and says
//      which of the project's customizations uxagent changed.
//
// The first step asks before it runs. The second is the `setup` of the version that was
// just installed, run as its own command: this file belongs to the version that is being
// replaced, and knows nothing about the new one. `npx uxagent setup` after installing by
// hand does the same as this command.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { AnswerError, EXIT_NEEDS_ANSWER, createAsker } from '../cli/ask.mjs';
import { CONFIG_REL } from '../config/defaults.mjs';
import { ConfigError, findRoot } from '../config/load.mjs';
import { compareVersions } from './changes.mjs';
import { addCommand, findPackage, lastLines, runCommand, selfPackage } from './packages.mjs';
import { PKG_NAME } from './reference.mjs';

const HELP = `Usage: npx uxagent update [--yes]

Updates uxagent in this project:

  1. Installs the newest uxagent as a dev dependency, with the project's package manager.
     It shows the command and asks first. This updates the scripts: they run from the
     installed package. The newest is the version npm tags \`latest\`; an installed
     pre-release (such as 0.2.0-alpha.1) follows whichever of \`next\` and
     \`latest\` is the higher version, so it reaches the release when that comes out.
     It never installs a version older than the one installed.
  2. Runs \`npx uxagent setup\`, which brings the skills and docs in .uxagent/.library/
     up to date, and names each of this project's customizations that uxagent changed
     its own version of.

  --yes        Go ahead with the install.
  -h, --help   Show this help.

Nothing in .uxagent/customizations/ is changed by an update. uxagent's changes to a
script or skill this project customized are shown by
\`npx uxagent customize <scripts|skills>/<name> --changes\`, to bring across by hand.

Installing uxagent yourself and then running \`npx uxagent setup\` does the same.

To update to a version that is not on npm, set UXAGENT_PACKAGE to where it is (a tarball,
a folder, or a git URL).`;

class UsageError extends Error {}

// Which npm tag an update follows: a pre-release follows `next`, so an alpha is not
// replaced by an older `latest`.
export const followedTag = (version) => (version.includes('-') ? 'next' : 'latest');

// The newest version for the installed one, with the tag that names it, or null when npm
// cannot say. A release follows `latest`. A pre-release follows `next`, and `latest` too:
// once the release it led up to is out, `latest` is ahead of the last pre-release (0.1.0
// comes after 0.1.0-alpha.9), and `next` may never move again. The higher of the two wins.
function newestFor(version, lookup) {
  const tags = version.includes('-') ? ['next', 'latest'] : ['latest'];
  const found = tags.map((tag) => ({ tag, version: lookup(tag) })).filter((t) => t.version);
  return found.reduce((best, t) => (best && compareVersions(best.version, t.version) >= 0 ? best : t), null);
}

// The version in what `npm view <name>@<tag> version --json` prints, or null when there is
// none. npm 11 and earlier print a string; npm 12 prints a list, with one version for a tag.
export function versionFrom(stdout) {
  try {
    const value = [JSON.parse(stdout)].flat();
    return value.length === 1 && typeof value[0] === 'string' ? value[0] : null;
  } catch {
    return null;
  }
}

// The version an npm tag points to, or null when npm cannot say (no network, no such tag).
function lookupTag(name, tag, cwd) {
  const result = runCommand('npm', ['view', `${name}@${tag}`, 'version', '--json'], { cwd, encoding: 'utf8' });
  return result.status === 0 ? versionFrom(result.stdout) : null;
}

const installedVersion = (dir) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version ?? null;
  } catch {
    return null;
  }
};

// `io` is for tests: the folder to run in, where to print, how to ask and run, and how to
// look up an npm tag.
export async function cli(argv, io = {}) {
  const ctx = { cwd: process.cwd(), log: console.log, error: console.error, ...io };
  const { log } = ctx;
  let asker = null;
  try {
    let yes;
    for (const arg of argv) {
      if (arg === '--help' || arg === '-h') {
        log(HELP);
        return 0;
      }
      if (arg === '--yes') yes = true;
      else throw new UsageError(`Unknown option \`${arg}\`.`);
    }
    const root = findRoot(ctx.cwd);
    if (!root) throw new ConfigError(`No ${CONFIG_REL} found here or in a parent folder, so there is nothing to update. To set uxagent up: \`npx uxagent setup\`.`);
    const before = findPackage(root, PKG_NAME);
    if (!before) {
      log('uxagent update: uxagent is not installed in this project, so there is nothing to update. `npx uxagent setup` adds it and sets the project up.');
      return 2;
    }
    const was = installedVersion(before);
    // The one UXAGENT_PACKAGE names, or the version the followed npm tag points to.
    const self = selfPackage();
    let target = self;
    if (!self.spec) {
      const found = newestFor(was ?? '', (name) => (ctx.lookup ?? lookupTag)(PKG_NAME, name, root));
      const tag = found?.tag ?? followedTag(was ?? '');
      const newest = found?.version;
      if (!newest) {
        log(`uxagent update: npm did not say which version \`${PKG_NAME}@${tag}\` is, so nothing was installed. Check the network, or run \`npm view ${PKG_NAME}@${tag} version\` to see what npm says. Nothing in the project was changed.`);
        return 1;
      }
      if (was && compareVersions(newest, was) < 0) {
        log(`uxagent update: npm's \`${tag}\` tag is uxagent ${newest}, which is older than the ${was} installed here, so nothing was installed. Nothing in the project was changed.`);
        if (!was.includes('-')) log(`  To try a pre-release, install it by its tag: \`npm install -D -E ${PKG_NAME}@next\`, then \`npx uxagent setup\`.`);
        return 1;
      }
      target = { ...self, version: newest };
    }
    const command = addCommand(root, [target]);

    asker = createAsker({ command: 'npx uxagent update', args: [], input: ctx.input, output: ctx.output, interactive: ctx.interactive });
    const go = await asker.ask({
      id: 'update',
      question: `Update uxagent in this project? It is at ${was} now. This installs the newest version as a dev dependency, then runs setup to bring the skills and docs along:`,
      detail: [command.join(' ')],
      flag: '--yes',
      confirm: true,
      answer: yes,
    });
    if (go === undefined) {
      asker.report(log);
      return EXIT_NEEDS_ANSWER;
    }
    if (go === false) {
      log('uxagent update: nothing was changed.');
      return 0;
    }

    const run = ctx.spawn ?? spawnSync;
    const stdio = asker.interactive ? 'inherit' : 'pipe';
    log(`uxagent update: installing the newest uxagent: ${command.join(' ')}`);
    const installed = runCommand(command[0], command.slice(1), { cwd: root, stdio, encoding: 'utf8' }, { run, ...(ctx.platform ? { platform: ctx.platform } : {}) });
    if (installed.status !== 0) {
      log('  That did not work. Run it yourself and read what it prints:');
      log(`    ${command.join(' ')}`);
      const said = lastLines(installed);
      if (said.length) {
        log(`  The last lines ${command[0]} printed:`);
        for (const line of said) log(`    ${line}`);
      }
      log('  Then run `npx uxagent setup` to finish the update. Nothing in the project was changed.');
      return 1;
    }
    const after = findPackage(root, PKG_NAME);
    const now = after && installedVersion(after);
    if (!now) {
      log('  The install finished, but uxagent is not in the project\'s node_modules. Install it, then run `npx uxagent setup`.');
      return 1;
    }
    log(now === was
      ? `uxagent update: uxagent ${now} is already the newest version. Running setup, so that the project matches it.`
      : `uxagent update: uxagent ${now} is installed (it was ${was}). The scripts are updated. Running setup to bring the skills and docs along.`);
    log('');

    // The new version's setup, as a command: it prints its own report.
    const setup = run(process.execPath, [path.join(after, 'bin/uxagent.mjs'), 'setup'], { cwd: root, stdio: 'inherit' });
    const code = setup.status ?? 1;
    if (code !== 0) {
      log('');
      log(`uxagent update: uxagent ${now} is installed, but setup did not finish. What it printed above says why. When that is dealt with, run \`npx uxagent setup\` again.`);
    }
    return code;
  } catch (err) {
    if (err instanceof UsageError) {
      ctx.error(`uxagent update: ${err.message} See \`npx uxagent update --help\`.`);
      return 2;
    }
    if (err instanceof AnswerError || err instanceof ConfigError) {
      ctx.error(`uxagent update: ${err.message}`);
      return 2;
    }
    throw err;
  } finally {
    asker?.close();
  }
}
