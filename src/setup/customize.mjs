// `npx uxagent customize`: makes a script or a skill this project's own, and looks after
// the ones it has. It always runs from the package, and shares setup's engine.
//
// A project's own version of a script is a copy of its folder in
// `.uxagent/customizations/scripts/<name>/`; of a skill, in
// `.uxagent/customizations/skills/<name>/`. That the folder is there is the whole record:
// the launcher runs the script from it, and setup points the stubs, the routing table,
// and the library's own files of the skill at it. Nothing is written to the lock.
//
// uxagent's later changes do not reach a customization. They are in the package's change
// log (changes.mjs): this command shows them, compares the project's version with
// uxagent's, and replaces a file with uxagent's when asked. It merges nothing.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AnswerError, EXIT_NEEDS_ANSWER, createAsker } from '../cli/ask.mjs';
import { CONFIG_REL, CUSTOM_DIR } from '../config/defaults.mjs';
import { ConfigError, findRoot, loadConfig } from '../config/load.mjs';
import { changesSince, compareVersions, releases } from './changes.mjs';
import { liveSkills } from './desired.mjs';
import { readLock } from './lock.mjs';
import { apply, describe, describeEdited, describeUnpaired, plan } from './plan.mjs';
import { LIBRARY, PKG_ROOT, VERSION, contentId, customScript, customSkill, hasScript, isCustomized, listFiles, matches, posix, readManifest } from './reference.mjs';

const HELP = `Usage: npx uxagent customize [scripts/<name> | skills/<name>] [options]

Makes one of uxagent's scripts or skills this project's own, so it can be changed here.
The project's version is a copy in ${CUSTOM_DIR}/, which uxagent never writes to.
Only scripts and skills can be customized. uxagent's docs are added to, not changed:
put this project's own docs in ${CUSTOM_DIR}/context/, reference/, or prompts/.

  (nothing)             List this project's customizations, and mark the ones the
                        installed uxagent release changed.
  scripts/<name>        Copy the script into ${CUSTOM_DIR}/scripts/<name>/.
                        \`npx uxagent <command>\` runs that version from then on.
  skills/<name>         Copy the skill into ${CUSTOM_DIR}/skills/<name>/, and
                        point the agent tools and AGENTS.md at that version.

  A script and its skill are customized separately: one does not bring the other.

With a customization named:
  --changes             Show what uxagent changed in its own version, release by release:
                        by default what the installed release changed.
  --since <version>     With --changes: every release after that version.
  --compare             Show how this project's version differs from uxagent's latest.
  --take <file>         Replace one file of this project's version with uxagent's latest.
                        Asks first.
  --remove              Delete this project's version and go back to uxagent's.
                        Asks first.
  --yes                 Go ahead with --take or --remove.

uxagent's changes are never merged into a customization. After an update, read what
changed (--changes), and bring across what you want by hand.`;

class UsageError extends Error {}

const KINDS = ['scripts', 'skills'];
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function parse(argv) {
  const opts = { target: null, answers: [] };
  for (let i = 0; i < argv.length; i++) {
    const [arg, inline] = argv[i].startsWith('--') && argv[i].includes('=') ? argv[i].split(/=(.*)/s) : [argv[i]];
    const value = () => {
      const v = inline ?? argv[++i];
      if (v === undefined || v.startsWith('--')) throw new UsageError(`${arg} needs a value.`);
      return v;
    };
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--changes') opts.changes = true;
    else if (arg === '--since') opts.since = value();
    else if (arg === '--compare') opts.compare = true;
    else if (arg === '--take') opts.take = value();
    else if (arg === '--remove') opts.remove = true;
    else if (arg === '--yes') { opts.yes = true; opts.answers.push(arg); }
    else if (arg.startsWith('-')) throw new UsageError(`Unknown option \`${argv[i]}\`.`);
    else if (opts.target !== null) throw new UsageError('Name one script or skill at a time.');
    else opts.target = arg;
  }
  const actions = ['changes', 'compare', 'take', 'remove'].filter((name) => opts[name] !== undefined);
  if (actions.length > 1) throw new UsageError('Use one of --changes, --compare, --take, and --remove at a time.');
  if (actions.length && opts.target === null) throw new UsageError(`--${actions[0]} needs the customization it is about, for example \`npx uxagent customize scripts/design-tokens --${actions[0]}${actions[0] === 'take' ? ' <file>' : ''}\`.`);
  if (opts.since !== undefined && !opts.changes) throw new UsageError('--since goes with --changes.');
  if (opts.since !== undefined && !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(opts.since)) throw new UsageError(`--since takes a version, for example \`--since 0.1.0\`, not \`${opts.since}\`.`);
  return opts;
}

// What a target names: { kind, name, key, own, source, skill }. A target is `scripts/<name>`
// or `skills/<name>`; a path that ends that way (its folder in the library or in
// customizations) is taken the same. A script may be named by its command.
function resolve(target, manifest) {
  const parts = posix(path.normalize(target)).replace(/\/+$/, '').split('/');
  const at = parts.findLastIndex((part) => KINDS.includes(part));
  const [kind, given, ...rest] = at === -1 ? [] : parts.slice(at);
  if (!given || rest.length) throw new UsageError(`\`${target}\` is not a script or a skill. Name one as \`scripts/<name>\` or \`skills/<name>\`: \`npx uxagent customize --help\`.`);
  const skill = manifest.skills.find((s) => s.name === given) ?? (kind === 'scripts' ? manifest.skills.find((s) => s.command === given) : undefined);
  const names = (list) => list.map((s) => s.name).join(', ');
  if (kind === 'skills') {
    if (!skill) throw new UsageError(`uxagent has no skill called \`${given}\`. The skills are: ${names(manifest.skills)}.`);
    return { kind, name: skill.name, key: `skills/${skill.name}`, own: customSkill(skill.name), source: path.join(PKG_ROOT, 'agents/skills', skill.name), skill };
  }
  if (skill && !hasScript(skill.name)) {
    throw new UsageError(skill.command
      ? `\`npx uxagent ${skill.command}\` always runs from the uxagent package and cannot be customized. Its skill can: \`npx uxagent customize skills/${skill.name}\`.`
      : `The skill \`${skill.name}\` has no script. The skill itself can be customized: \`npx uxagent customize skills/${skill.name}\`.`);
  }
  if (!skill) throw new UsageError(`uxagent has no script called \`${given}\`. The scripts are: ${names(manifest.skills.filter((s) => hasScript(s.name)))}.`);
  return { kind, name: skill.name, key: `scripts/${skill.name}`, own: customScript(skill.name), source: path.join(PKG_ROOT, 'scripts', skill.name), skill };
}

// ---------------------------------------------------------------------------------------
// A skill's files, as they have to read from the project's folder.

// A skill is written to link to its neighbours in the library (`../../context/x.md`).
// From `.uxagent/customizations/skills/<name>/` those links would lead nowhere, so each
// one that leaves the skill's own folder is rewritten to reach the same file in the
// library. Links inside the folder, web links, and anchors stay as they are.
export function relink(text, name, rel) {
  const from = path.posix.dirname(`${LIBRARY}/skills/${name}/${rel}`);
  const to = path.posix.dirname(`${customSkill(name)}/${rel}`);
  const home = `${LIBRARY}/skills/${name}/`;
  const move = (target) => {
    const cut = target.search(/[#?]/);
    const file = cut === -1 ? target : target.slice(0, cut);
    const tail = cut === -1 ? '' : target.slice(cut);
    if (!file || /^[a-z][a-z0-9+.-]*:/i.test(file) || file.startsWith('/')) return target;
    const reached = path.posix.normalize(path.posix.join(from, file));
    if (`${reached}/`.startsWith(home)) return target;
    return `${path.posix.relative(to, reached)}${file.endsWith('/') ? '/' : ''}${tail}`;
  };
  return text
    .replace(/(\]\()([^)\s]+)((?:\s+"[^"]*")?\))/g, (_, open, target, close) => `${open}${move(target)}${close}`)
    .replace(/^(\[[^\]]+\]:\s+)(\S+)/gm, (_, label, target) => `${label}${move(target)}`);
}

// uxagent's current version of a script's or a skill's files, as a project's own version
// starts out: path -> content.
function upstream(item) {
  const files = new Map();
  for (const rel of listFiles(item.source)) {
    const bytes = fs.readFileSync(path.join(item.source, rel));
    files.set(rel, item.kind === 'skills' && rel.endsWith('.md') ? Buffer.from(relink(bytes.toString('utf8'), item.name, rel)) : bytes);
  }
  return files;
}

// ---------------------------------------------------------------------------------------
// The actions.

// Every customization in the project: [{ kind, name, key, known, changed }]. `known` is
// false for a folder uxagent has no script or skill for; `changed` says the installed
// release changed uxagent's version of it.
export function customizations(root, manifest = readManifest()) {
  // The entry for the installed version, not the newest file: before a release, the
  // package can carry an entry for a version later than its own.
  const installed = releases().find((release) => release.version === VERSION);
  const out = [];
  for (const kind of KINDS) {
    const dir = path.join(root, CUSTOM_DIR, kind);
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (!entry.isDirectory()) continue;
      const skill = manifest.skills.find((s) => s.name === entry.name);
      const known = Boolean(skill) && (kind === 'skills' || hasScript(entry.name));
      const key = `${kind}/${entry.name}`;
      out.push({ kind, name: entry.name, key, known, changed: Boolean(installed?.changed[key]) });
    }
  }
  return out;
}

// The release notes line for an update: which customizations uxagent changed in the
// releases after `since`, each with the command that shows the changes.
export function changedSince(root, since) {
  const lines = [];
  for (const item of customizations(root).filter((c) => c.known)) {
    const versions = changesSince(item.key, since).map((c) => c.version);
    if (versions.length) lines.push({ ...item, versions, command: `npx uxagent customize ${item.key} --changes --since ${since}` });
  }
  return lines;
}

function list(config, { log }) {
  const all = customizations(config.root);
  if (!all.length) {
    log(`uxagent customize: this project has no customizations. It runs uxagent ${VERSION}'s scripts and skills as they are.`);
    log('  To change what one does here: `npx uxagent customize scripts/<name>` or `npx uxagent customize skills/<name>`.');
    return 0;
  }
  log(`uxagent customize: ${plural(all.length, 'customization')} in ${CUSTOM_DIR}/ (uxagent ${VERSION}):`);
  for (const item of all) {
    const note = !item.known ? `  (uxagent has no ${item.kind === 'scripts' ? 'script' : 'skill'} of this name, so nothing uses it)`
      : item.changed ? `  (uxagent ${VERSION} changed its own version)` : '';
    log(`  ${item.key}${note}`);
  }
  const changed = all.filter((item) => item.changed && item.known);
  if (changed.length) {
    log(`To see what changed in ${changed.length === 1 ? 'it' : 'each'}:`);
    for (const item of changed) log(`  npx uxagent customize ${item.key} --changes`);
    log('  Bring across what you want by hand: uxagent never merges into a customization.');
  }
  return 0;
}

// The library files of a skill that were edited here, which a new customization keeps.
function editedLibraryFiles(config, name) {
  const lock = readLock(config.root);
  const edited = new Map();
  const dir = `${LIBRARY}/skills/${name}`;
  for (const rel of listFiles(path.join(config.root, dir))) {
    const entry = lock.library[`${dir}/${rel}`];
    const bytes = fs.readFileSync(path.join(config.root, dir, rel));
    if (entry && !matches(bytes, entry.ref)) edited.set(rel, bytes);
  }
  return edited;
}

// Runs setup's plan so the library, the stubs, and the routing table follow a skill that
// was just customized or given back. Library files of that one skill are replaced even
// when they were edited: the edit is in the project's version now, or was given up.
function follow(config, name) {
  const mine = (rel) => rel.startsWith(`${LIBRARY}/skills/${name}/`);
  const result = plan(config, { reset: mine });
  apply(result);
  // A file whose markers are not a pair is not written, here or by setup.
  const unpaired = describeUnpaired(result);
  return [...describe(result, { applied: true }), ...unpaired.map((line) => `  ${line}`), ...(unpaired.length ? ['    Then run `npx uxagent setup`, so that file follows too.'] : [])];
}

function make(config, item, { log }) {
  const { root } = config;
  const what = item.kind === 'scripts' ? 'script' : 'skill';
  if (isCustomized(root, item.own)) {
    log(`uxagent customize: ${item.key} is already this project's own, in ${item.own}/. Nothing was changed.`);
    log(`  To see how it differs from uxagent's: \`npx uxagent customize ${item.key} --compare\`. To go back to uxagent's: \`--remove\`.`);
    return 0;
  }
  if (item.kind === 'skills' && !liveSkills(config).some((skill) => skill.name === item.name)) {
    log(`uxagent customize: the skill \`${item.name}\` is off in this project (its module is off, or it is opted out under \`skills\` in ${CONFIG_REL}), so there is nothing to customize. Nothing was changed.`);
    return 2;
  }
  // Setup has to be able to run: an edited library file of another skill, or a doc, would
  // stop it half way through pointing things at the new version.
  // So would a file whose uxagent markers are not a pair.
  const planned = item.kind === 'skills' ? plan(config) : { edited: [], unpaired: [] };
  const blocking = planned.edited.filter((e) => e.skill !== item.name);
  if (blocking.length || planned.unpaired.length) {
    log('uxagent customize: stopped before changing anything.');
    for (const line of [...describeEdited({ config, edited: blocking }), ...describeUnpaired(planned)]) log(`  ${line}`);
    log(`  Then run \`npx uxagent customize ${item.key}\` again.`);
    return 1;
  }
  const files = upstream(item);
  const kept = item.kind === 'skills' ? editedLibraryFiles(config, item.name) : new Map();
  for (const [rel, bytes] of kept) files.set(rel, rel.endsWith('.md') ? Buffer.from(relink(bytes.toString('utf8'), item.name, rel)) : bytes);
  for (const [rel, bytes] of files) {
    const file = path.join(root, item.own, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, bytes);
  }
  log(`uxagent customize: ${item.key} is now this project's own.`);
  log(`  Copied ${plural(files.size, 'file')} into ${item.own}/.`);
  if (kept.size) log(`  ${kept.size === 1 ? 'It has' : 'They have'} the ${kept.size === 1 ? 'edit' : 'edits'} that ${kept.size === 1 ? 'was' : 'were'} made in ${LIBRARY}/skills/${item.name}/ (${[...kept.keys()].join(', ')}).`);
  if (item.kind === 'scripts') {
    log(`  \`npx uxagent ${item.skill.command}\` runs that version from now on.`);
    log(`  Its skill still describes uxagent's script. If your changes alter what the skill should say, customize it too: \`npx uxagent customize skills/${item.name}\`.`);
    if (item.name === 'design-validator') log('  The editor loads the validator\'s rules from the script\'s folder: run `npx uxagent editor-setup` again so it loads this version.');
  } else {
    for (const line of follow(config, item.name)) log(line);
    log(`  Agents read that version from now on: the skill stubs, AGENTS.md, and ${LIBRARY}/skills/${item.name}/ point at it.`);
    if (hasScript(item.name)) log(`  Its script is still uxagent's. To change what \`npx uxagent ${item.skill.command}\` does: \`npx uxagent customize scripts/${item.name}\`.`);
  }
  log(`  Commit it before you edit it, so that git shows your changes apart from uxagent's version of the ${what}.`);
  log(`  uxagent's updates no longer reach this ${what}. After an update, \`npx uxagent customize\` says whether uxagent changed its own.`);
  return 0;
}

const missing = (item, log) => {
  log(`uxagent customize: ${item.key} is not customized in this project (there is no ${item.own}/). Nothing was changed.`);
  log(`  To make it this project's own: \`npx uxagent customize ${item.key}\`.`);
  return 2;
};

function showChanges(config, item, opts, { log }) {
  const lock = readLock(config.root);
  const all = releases();
  // By default: what the installed release changed. In a project that has not run setup
  // since uxagent was updated, everything since the version it was set up with.
  const behind = lock.uxagent && compareVersions(lock.uxagent, VERSION) < 0 ? lock.uxagent : null;
  const since = opts.since ?? behind ?? all.filter((release) => compareVersions(release.version, VERSION) < 0).at(-1)?.version ?? null;
  const entries = changesSince(item.key, since);
  const range = since === null ? `up to ${VERSION}` : `after ${since}, up to ${VERSION}`;
  if (!entries.length) {
    log(`uxagent customize: uxagent did not change its own version of ${item.key} in the releases ${range}.`);
    if (opts.since === undefined) log('  For earlier releases: `--since <version>`.');
    return 0;
  }
  log(`uxagent customize: what uxagent changed in its own version of ${item.key}, in the releases ${range}:`);
  for (const entry of entries) {
    log('');
    log(`uxagent ${entry.version}`);
    if (entry.added) log(`  New in this release.`);
    if (entry.removed) log(`  No longer part of uxagent from this release on.`);
    for (const file of entry.files ?? []) {
      log(`  ${file.path}  (${file.change})`);
      for (const line of file.diff.replace(/\n$/, '').split('\n')) log(`    ${line}`);
    }
  }
  log('');
  log(`None of this is in ${item.own}/. Bring across what you want by hand.`);
  log(`  \`npx uxagent customize ${item.key} --compare\` shows your version against uxagent's latest; \`--take <file>\` replaces one file with uxagent's.`);
  return 0;
}

// A unified diff of two versions of a file, or null when git is not there to make it.
function diffLines(theirs, ours) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-compare-'));
  try {
    fs.writeFileSync(path.join(dir, 'uxagent'), theirs);
    fs.writeFileSync(path.join(dir, 'yours'), ours);
    const result = spawnSync('git', ['diff', '--no-index', '--no-color', '--no-ext-diff', 'uxagent', 'yours'], { cwd: dir, encoding: 'utf8' });
    if (result.error || result.status > 1) return null;
    const from = result.stdout.indexOf('\n@@');
    return from === -1 ? [] : result.stdout.slice(from + 1).replace(/\n$/, '').split('\n');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function compare(config, item, { log }) {
  const theirs = upstream(item);
  const dir = path.join(config.root, item.own);
  const ours = new Map(listFiles(dir).map((rel) => [rel, fs.readFileSync(path.join(dir, rel))]));
  const rows = [];
  for (const rel of [...new Set([...theirs.keys(), ...ours.keys()])].sort()) {
    const [a, b] = [theirs.get(rel), ours.get(rel)];
    if (a && b && matches(b, contentId(a))) continue;
    rows.push({ rel, state: !a ? 'only in this project' : !b ? 'only in uxagent\'s' : 'different', a, b });
  }
  if (!rows.length) {
    log(`uxagent customize: ${item.key} is the same as uxagent ${VERSION}'s version, file for file.`);
    log(`  If it is not going to be changed here, \`npx uxagent customize ${item.key} --remove\` goes back to uxagent's, which then updates itself.`);
    return 0;
  }
  log(`uxagent customize: ${item.own}/ against uxagent ${VERSION}'s version (lines with - are uxagent's, lines with + are this project's):`);
  for (const row of rows) {
    log('');
    log(`${row.rel}  (${row.state})`);
    if (row.state !== 'different') continue;
    const lines = diffLines(row.a, row.b);
    if (lines === null) log('    The difference cannot be shown here: git is not installed.');
    else for (const line of lines) log(`    ${line}`);
  }
  log('');
  log(`To replace one file with uxagent's: \`npx uxagent customize ${item.key} --take <file>\`.`);
  return 0;
}
async function take(config, item, opts, { log, asker }) {
  const theirs = upstream(item);
  // The file, as a path inside the customization or as a path from the project root.
  const given = posix(path.normalize(opts.take));
  const rel = given.startsWith(`${item.own}/`) ? given.slice(item.own.length + 1) : given;
  if (!theirs.has(rel)) {
    log(`uxagent customize: uxagent's version of ${item.key} has no file \`${rel}\`. Nothing was changed.`);
    log(`  Its files are: ${[...theirs.keys()].join(', ')}.`);
    return 2;
  }
  const file = path.join(config.root, item.own, rel);
  const bytes = theirs.get(rel);
  if (fs.existsSync(file) && fs.readFileSync(file).equals(bytes)) {
    log(`uxagent customize: ${item.own}/${rel} is already uxagent ${VERSION}'s version. Nothing was changed.`);
    return 0;
  }
  const go = await asker.ask({
    id: 'take',
    question: `--take will replace ${item.own}/${rel} with uxagent ${VERSION}'s version of that file. What this project changed in it is lost unless it is committed in git.`,
    flag: '--yes',
    confirm: true,
    answer: opts.yes,
  });
  if (go === undefined) return null;
  if (go === false) {
    log('uxagent customize: nothing was changed.');
    return 0;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, bytes);
  log(`uxagent customize: ${item.own}/${rel} is now uxagent ${VERSION}'s version. The rest of ${item.key} is still this project's.`);
  return 0;
}

async function remove(config, item, opts, { log, asker }) {
  const dir = path.join(config.root, item.own);
  const count = listFiles(dir).length;
  const what = item.kind === 'scripts' ? 'script' : 'skill';
  const go = await asker.ask({
    id: 'remove',
    question: `--remove will delete ${item.own}/ (${plural(count, 'file')}): this project's own version of the ${what}. uxagent's version takes its place. What this project changed is lost unless it is committed in git.`,
    flag: '--yes',
    confirm: true,
    answer: opts.yes,
  });
  if (go === undefined) return null;
  if (go === false) {
    log('uxagent customize: nothing was changed.');
    return 0;
  }
  fs.rmSync(dir, { recursive: true });
  // The kind's folder, and the zone's, are left even when empty: they are the project's.
  log(`uxagent customize: deleted ${item.own}/. ${item.key} is uxagent's again, and updates with it.`);
  if (item.kind === 'scripts') {
    log(`  \`npx uxagent ${item.skill.command}\` runs the script in the uxagent package from now on.`);
    if (item.name === 'design-validator') log('  The editor loads the validator\'s rules from the script\'s folder: run `npx uxagent editor-setup` again so it loads uxagent\'s.');
  } else if (liveSkills(config).some((skill) => skill.name === item.name)) {
    for (const line of follow(config, item.name)) log(line);
    log(`  The skill stubs and AGENTS.md point at ${LIBRARY}/skills/${item.name}/ again.`);
  }
  return 0;
}

// `io` is for tests: the folder to run in, where to print, and how to ask.
export async function cli(argv, io = {}) {
  const ctx = { cwd: process.cwd(), log: console.log, error: console.error, ...io };
  const { log } = ctx;
  let asker = null;
  try {
    const opts = parse(argv);
    if (opts.help) {
      log(HELP);
      return 0;
    }
    const root = findRoot(ctx.cwd);
    if (!root) throw new ConfigError(`No ${CONFIG_REL} found here or in a parent folder. Run \`npx uxagent setup\` first.`);
    const config = loadConfig({ root });
    if (opts.target === null) return list(config, ctx);
    const item = resolve(opts.target, readManifest());
    if (opts.changes === undefined && opts.compare === undefined && opts.take === undefined && !opts.remove) return make(config, item, ctx);
    if (!isCustomized(root, item.own)) return missing(item, log);
    if (opts.changes) return showChanges(config, item, opts, ctx);
    if (opts.compare) return compare(config, item, ctx);
    asker = createAsker({ command: 'npx uxagent customize', args: argv.filter((arg) => arg !== '--yes'), input: ctx.input, output: ctx.output, interactive: ctx.interactive });
    const code = await (opts.remove ? remove : take)(config, item, opts, { log, asker });
    if (code !== null) return code;
    asker.report(log);
    return EXIT_NEEDS_ANSWER;
  } catch (err) {
    if (err instanceof UsageError) {
      ctx.error(`uxagent customize: ${err.message}${/--help/.test(err.message) ? '' : ' See `npx uxagent customize --help`.'}`);
      return 2;
    }
    if (err instanceof AnswerError || err instanceof ConfigError) {
      ctx.error(`uxagent customize: ${err.message}`);
      return 2;
    }
    throw err;
  } finally {
    asker?.close();
  }
}
