// What setup wants in a project, worked out from the config and the package. Nothing here
// reads the lock for anything but "did uxagent write this path", and nothing is written.
//
//   library    what goes in `.uxagent/.library/`: the package's skills and docs, byte for
//              byte, and a pointer in place of each file of a skill the project customized
//   generated  files setup renders outside it: skill stubs, Cursor rules, agent entry files
//   blocks     marked sections inside files the project owns
//   seeds      starter files, written once and then the project's
//   starter    the files of a starter design system, on the run that applies it
//              (starters.mjs): seeds too, listed again so the plan can report the ones it
//              leaves alone
import fs from 'node:fs';
import path from 'node:path';
import { CUSTOM_DIR, DEFAULT_PATHS, PROTOTYPES_DIR, STATE_DIR } from '../config/defaults.mjs';
import { ConfigError, projectPath as mapPath } from '../config/load.mjs';
import { stackSeeds, starterSeeds } from './starters.mjs';
import { DOC_FOLDERS, LIBRARY, PKG_ROOT, customSkill, hasScript, isCustomized, lf, listFiles, posix, readManifest, sameFile, sentence } from './reference.mjs';

export const MD_MARKERS = ['<!-- uxagent:start -->', '<!-- uxagent:end -->'];
export const HASH_MARKERS = ['# uxagent:start', '# uxagent:end'];
export const markersFor = (rel) => (rel.endsWith('.gitignore') ? HASH_MARKERS : MD_MARKERS);

// Where each agent tool finds project skills. Verified against each tool's own docs on
// 2026-12-01: Claude Code reads only `.claude/skills/`; Cursor, Copilot, Gemini CLI, and
// Antigravity all read `.agents/skills/`, the folder the tools share. Cursor reads
// `.cursor/skills/` as well, and gets no stubs there: it would list every skill twice.
export const SKILL_DIRS = {
  claude: '.claude/skills',
  cursor: '.agents/skills',
  copilot: '.agents/skills',
  gemini: '.agents/skills',
  antigravity: '.agents/skills',
};

// Files for tools that need to be pointed at AGENTS.md. Cursor and Antigravity read it on
// their own.
export const ENTRY_FILES = { claude: 'CLAUDE.md', gemini: 'GEMINI.md', copilot: '.github/copilot-instructions.md' };
// How a tool's own instruction file pulls another file in, where it can.
const IMPORTS = { claude: '@AGENTS.md', gemini: '@./AGENTS.md' };

function entryFile(tool, agentsLink) {
  const title = { claude: 'CLAUDE.md', gemini: 'GEMINI.md', copilot: 'Copilot instructions' }[tool];
  const body = `See [\`AGENTS.md\`](${agentsLink}) for how to work in this repo. It is the single source of truth\nfor any AI tool working here.\n`;
  return `# ${title}\n\n${IMPORTS[tool] ? `${IMPORTS[tool]}\n\n` : ''}${body}`;
}

// `<!-- if:name -->…<!-- endif -->` blocks, `{{doc:path}}`, and `{{name}}`.
export function render(text, { flags, vars, doc }) {
  return text
    .replace(/^<!-- if:([\w-]+) -->\n([\s\S]*?)^<!-- endif -->\n/gm, (_, name, body) => (flags[name] ? body : ''))
    .replace(/\{\{doc:([^}]+)\}\}/g, (_, rel) => doc(rel))
    .replace(/\{\{(\w+)\}\}/g, (match, name) => vars[name] ?? match);
}

// The frontmatter block of a skill, verbatim, so a stub carries every key the skill sets.
const frontmatter = (markdown) => /^---\n[\s\S]*?\n---\n/.exec(markdown)?.[0] ?? '';

// What only a prototype workspace is seeded with: the root `ARCHITECTURE.md`, a README for
// its owner, and the folder its prototypes go in. templates/prototype/ mirrors the
// workspace root. Returns project path -> absolute source.
const PROTOTYPE_TEMPLATES = path.join(PKG_ROOT, 'templates/prototype');
export const PROTOTYPE_README = 'README.md';
export function prototypeSeeds(paths) {
  const from = `${PROTOTYPES_DIR}/`;
  return new Map(listFiles(PROTOTYPE_TEMPLATES).map((rel) => [
    rel.startsWith(from) ? `${paths.prototypes}/${rel.slice(from.length)}` : rel,
    path.join(PROTOTYPE_TEMPLATES, rel),
  ]));
}

// A README the folder already has, under any spelling: `readme.md`, `README`, `Readme.txt`.
const ownReadme = (root) => fs.readdirSync(root).some((name) => name !== PROTOTYPE_README && /^readme(\.[a-z0-9]+)?$/i.test(name));

// The skills that are on: their module is on and the project has not opted out.
export const liveSkills = (config, manifest = readManifest()) => manifest.skills
  .filter((skill) => config.modules[skill.module] && config.skills[skill.name] !== false);

// A name under `skills` that is no skill would be an opt-out that does nothing, so it is an
// error. Only setup can check it: the skills are listed in the package's manifest.
function checkSkillNames(config, manifest) {
  const names = manifest.skills.map((skill) => skill.name);
  const unknown = Object.keys(config.skills).find((name) => !names.includes(name) && !name.startsWith('$'));
  if (unknown !== undefined) {
    throw new ConfigError(`Unknown skill \`${unknown}\` under \`skills\` in ${STATE_DIR}/config.json. The skills are: ${names.join(', ')}.`);
  }
}

// `starter` is the starter design system this run applies, or null, and `stack` the stack
// chosen for it. Their files are wanted on that run only: a starter is a one-time scaffold.
export function desired(config, lock, { starter = null, stack = null } = {}) {
  const { root, paths, modules } = config;
  const manifest = readManifest();
  checkSkillNames(config, manifest);
  const exists = (rel) => fs.existsSync(path.join(root, rel));
  // Read to be compared with what setup would write, so without regard to line endings.
  const read = (rel) => (exists(rel) ? lf(fs.readFileSync(path.join(root, rel), 'utf8')) : null);
  const ours = (rel) => rel in lock.generated;

  // The skills that are on, and which of them the project has made its own.
  const skills = liveSkills(config, manifest);
  const customized = new Set(skills.filter((skill) => isCustomized(root, customSkill(skill.name))).map((skill) => skill.name));

  // A packaged file, as agents in the project should name it: in the library, or in the
  // project's own version of the skill it belongs to.
  const doc = (rel) => {
    const [folder, name] = rel.split('/');
    return `${folder === 'skills' && customized.has(name) ? CUSTOM_DIR : LIBRARY}/${rel}`;
  };
  const ctx = {
    flags: {
      ...modules,
      customDesignSystem: paths.designSystem !== DEFAULT_PATHS.designSystem,
      customUx: paths.ux !== DEFAULT_PATHS.ux,
      hasApps: config.apps.length > 0,
      prototype: config.mode === 'prototype',
      noPrototype: config.mode === 'prototype' && config.apps.length === 0,
    },
    vars: {
      designSystem: paths.designSystem,
      ux: paths.ux,
      prototypes: paths.prototypes,
      sourceFolders: sentence(config.sourceFolders().map((folder) => `\`${folder === '.' ? './' : `${folder}/`}\``)),
      sourceGlobs: config.sourceGlobs('**').join(', '),
    },
    doc,
  };

  const library = new Map(); // project path -> { source } (a packaged file) or { content, kind: 'pointer' }
  const generated = new Map(); // project path -> { content, kind }
  const blocks = []; // marked sections inside files the project owns
  const kept = []; // files left alone because the project has its own

  const copyTree = (from, to) => {
    for (const rel of listFiles(path.join(PKG_ROOT, from))) library.set(`${to}/${rel}`, { source: path.join(PKG_ROOT, from, rel) });
  };

  // Context, reference docs, and prompts are written whole, whatever the modules: they link
  // to each other, and the routing table decides what an agent loads.
  for (const dir of DOC_FOLDERS) copyTree(`agents/${dir}`, `${LIBRARY}/${dir}`);

  // A skill that is off is not written. A skill the project customized is read from the
  // project's own folder, so each of its documents in the library becomes a pointer to
  // that one: a link to the skill from any other doc still lands on something that says
  // where to go. Scripts are never copied: they run from the installed package. `scripts`
  // is the skills whose script the project can run.
  const scripts = skills.filter((skill) => hasScript(skill.name));
  for (const skill of skills) {
    const from = `agents/skills/${skill.name}`;
    const to = `${LIBRARY}/skills/${skill.name}`;
    if (!customized.has(skill.name)) {
      copyTree(from, to);
      continue;
    }
    for (const rel of listFiles(path.join(PKG_ROOT, from)).filter((file) => file.endsWith('.md'))) {
      const own = `${customSkill(skill.name)}/${rel}`;
      const link = posix(path.relative(path.dirname(`${to}/${rel}`), own));
      library.set(`${to}/${rel}`, {
        kind: 'pointer',
        content: `This project has its own version of the \`${skill.name}\` skill. Read [\`${own}\`](${link}) instead of this file.\n\n`
          + `Written by \`npx uxagent setup\`. To go back to uxagent's version: \`npx uxagent customize skills/${skill.name} --remove\`.\n`,
      });
    }
  }

  // Skill stubs, one per skill in each folder a configured agent tool reads. A file that
  // is already at a stub's path and that uxagent did not write is the project's own skill
  // of that name: it wins.
  const readers = new Map(); // skills folder -> the configured tools that read it
  for (const tool of config.agents) {
    const dir = SKILL_DIRS[tool];
    if (dir) readers.set(dir, [...(readers.get(dir) ?? []), tool]);
  }
  const shadowed = new Set();
  for (const skill of skills) {
    const source = fs.readFileSync(path.join(PKG_ROOT, 'agents/skills', skill.name, 'SKILL.md'), 'utf8');
    const stub = `${frontmatter(source)}\nRead and follow \`${doc(`skills/${skill.name}/SKILL.md`)}\`.\n\n`
      + 'If that file is missing, run `npx uxagent setup` to put it back.\n\n'
      + (customized.has(skill.name)
        ? `Written by \`npx uxagent setup\`. This project has its own version of this skill, which is the file above. To go back to uxagent's: \`npx uxagent customize skills/${skill.name} --remove\`. `
        : `Written by \`npx uxagent setup\`. To change what this skill does in this project, run \`npx uxagent customize skills/${skill.name}\`, then edit the version that makes. `)
      + `To drop the skill, set \`"${skill.name}": false\` under \`skills\` in \`.uxagent/config.json\` and run \`npx uxagent setup\`.\n`;
    for (const [dir, tools] of readers) {
      const rel = `${dir}/${skill.name}/SKILL.md`;
      if (exists(rel) && !ours(rel) && read(rel) !== stub) {
        shadowed.add(skill.name);
        kept.push({ path: rel, reason: `the project has its own \`${skill.name}\` skill, so uxagent's is not offered to ${sentence(tools)}` });
      } else {
        generated.set(rel, { content: stub, kind: 'stub' });
      }
    }
  }
  const routed = new Set(skills.filter((s) => !shadowed.has(s.name)).map((s) => s.name));

  // Cursor rules.
  if (config.agents.includes('cursor')) {
    for (const rule of manifest.cursorRules.filter((r) => modules[r.module])) {
      const template = fs.readFileSync(path.join(PKG_ROOT, 'templates/cursor/rules', `${rule.name}.mdc`), 'utf8');
      const rendered = render(template, ctx);
      // A rule that attaches by glob has nothing to attach to until the project has an app.
      if (!/^globs:[ \t]*$/m.test(rendered)) generated.set(`.cursor/rules/ux-${rule.name}.mdc`, { content: rendered, kind: 'rule' });
    }
  }

  // The AGENTS.md block.
  const rows = manifest.routes
    .filter((r) => modules[r.module] && (!r.skill || routed.has(r.skill)))
    .map((r) => {
      const target = r.read.startsWith('project:') ? mapPath(paths, r.read.slice('project:'.length)) : doc(r.read);
      return `| ${r.when} | \`${target}\`${r.note ? ` (${r.note})` : ''} |`;
    });
  const blockTemplate = fs.readFileSync(path.join(PKG_ROOT, 'templates/agents-block.md'), 'utf8');
  blocks.push({
    path: 'AGENTS.md',
    markers: MD_MARKERS,
    content: render(blockTemplate, { ...ctx, vars: { ...ctx.vars, routes: rows.join('\n') } }).trimEnd(),
    createWith: '# AGENTS.md\n\nInstructions for AI agents working in this repo.\n\n',
  });

  // Entry files for tools that are not sure to read AGENTS.md on their own. One that is a
  // link to AGENTS.md is AGENTS.md: the tool reads the block already, and anything written
  // to it would land in that file.
  for (const [tool, rel] of Object.entries(ENTRY_FILES)) {
    if (!config.agents.includes(tool)) continue;
    if (sameFile(path.join(root, rel), path.join(root, 'AGENTS.md'))) continue;
    const link = posix(path.relative(path.dirname(rel), 'AGENTS.md'));
    const whole = entryFile(tool, link);
    const current = read(rel);
    if (current === null || ours(rel) || current === whole) {
      generated.set(rel, { content: whole, kind: 'entry' });
    } else if (!/AGENTS\.md/.test(current.replace(/<!-- uxagent:start -->[\s\S]*?<!-- uxagent:end -->/, ''))) {
      blocks.push({
        path: rel,
        markers: MD_MARKERS,
        content: `${IMPORTS[tool] ? `${IMPORTS[tool]}\n\n` : ''}Also read [\`AGENTS.md\`](${link}): it holds the design-system rules for this repo.`,
      });
    }
  }

  // .gitignore. A prototype workspace is uxagent's to set up, so it also ignores what a
  // new repo must never commit. In Production mode the repo's own rules stay in charge.
  // Exports are the end of the pipeline: rebuilt on demand, taken to other tools, never
  // a source. The folder's own README is the one file in it that is the project's.
  const ignored = [`# Exports of the design system. Regenerate with \`npx uxagent design-export\`.`, `${paths.export}/*`, `!${paths.export}/README.md`];
  if (config.mode === 'prototype') {
    ignored.push('# Installed packages (`npm install` puts them back), secrets, and system files.', 'node_modules/', '.env', '.DS_Store');
  }
  blocks.push({ path: '.gitignore', markers: HASH_MARKERS, content: ignored.join('\n') });

  // Seeds: starter files the project owns from the moment they are written.
  const seeds = new Map(); // project path -> absolute source
  const seedTree = (from, to) => {
    for (const rel of listFiles(path.join(PKG_ROOT, from))) seeds.set(`${to}/${rel}`, path.join(PKG_ROOT, from, rel));
  };
  seedTree('templates/ux', paths.ux);
  seedTree('templates/uxagent', paths.state);
  seedTree('templates/design-system', paths.designSystem);
  // The backlog starts as the validator writes it for no deviations, so the validator's
  // first run in a new project changes nothing. It is the validator's file from then on.
  if (!modules.validator) seeds.delete(paths.backlog);
  if (modules.workflow) seeds.set('.github/pull_request_template.md', path.join(PKG_ROOT, 'templates/github/pull_request_template.md'));
  if (modules.ci) seedTree('templates/github/workflows', '.github/workflows');
  // The README is for a folder that has none: an existing one, however it is spelled, is
  // the project's.
  if (config.mode === 'prototype') {
    for (const [rel, source] of prototypeSeeds(paths)) {
      if (rel !== PROTOTYPE_README || !ownReadme(root)) seeds.set(rel, source);
    }
  }

  // A starter's file takes the place of setup's own seed at the same path.
  // So does a file of the stack chosen for it.
  const fromStarter = new Map([...starterSeeds(starter, paths, stack), ...(starter ? stackSeeds(starter, stack, config) : [])]);
  for (const [rel, source] of fromStarter) seeds.set(rel, source);

  return { library, generated, blocks, seeds, fromStarter: new Set(fromStarter.keys()), kept, skills, scripts, customized };
}
