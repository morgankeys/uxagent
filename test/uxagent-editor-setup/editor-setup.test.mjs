// editor-setup: what it detects, what it writes, and how it treats the editor files a
// project already has.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { applyOps, JsoncError, readKey } from '../../scripts/uxagent-editor-setup/jsonc.mjs';
import { cli } from '../../scripts/uxagent-editor-setup/index.mjs';

const EDITOR_CONFIG = 'node_modules/uxagent/scripts/design-validator/editor-config.mjs';
const CUSTOM_CONFIG = '.uxagent/customizations/scripts/design-validator/editor-config.mjs';

// A temp project. `files` are written as given; `pkg` is package.json.
function project({ files = {}, pkg, config = {}, editorConfig = true } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-editor-'));
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  };
  write('.uxagent/config.json', JSON.stringify({ version: 2, ...config }));
  if (pkg) write('package.json', JSON.stringify(pkg));
  if (editorConfig) write(EDITOR_CONFIG, 'export default {};\n');
  for (const [rel, text] of Object.entries(files)) write(rel, text);
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  const exists = (rel) => fs.existsSync(path.join(root, rel));
  const run = async (args = []) => {
    const out = [];
    const err = [];
    const code = await cli(args, { cwd: root, out: (l) => out.push(l), err: (l) => err.push(l) });
    return { code, out: out.join('\n'), err: err.join('\n') };
  };
  return { root, write, read, exists, run };
}

const SVELTE = {
  files: {
    'src/App.svelte': '<h1>hi</h1>\n<style>h1 { color: red; }</style>\n',
    'src/main.ts': 'export {};\n',
    'src/app.css': 'body { margin: 0; }\n',
    'stylelint.config.mjs': 'export default { extends: [] };\n',
  },
  pkg: { devDependencies: { stylelint: '18.0.0', eslint: '9.0.0', prettier: '3.0.0', svelte: '5.0.0' } },
};

test('a project with no editor files gets both, with an extension for each file type and linter', async () => {
  const p = project(SVELTE);
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /app \(src\): \.css 1, \.svelte 1, \.ts 1/);
  assert.match(r.out, /Linters and formatter: Stylelint \(stylelint\.config\.mjs\), ESLint, Prettier\./);
  assert.deepEqual(JSON.parse(p.read('.vscode/extensions.json')).recommendations, [
    'svelte.svelte-vscode',
    'stylelint.vscode-stylelint',
    'dbaeumer.vscode-eslint',
    'esbenp.prettier-vscode',
  ]);
  const settings = JSON.parse(p.read('.vscode/settings.json'));
  assert.deepEqual(settings['stylelint.validate'], ['css', 'postcss', 'svelte']);
  assert.equal(settings['css.validate'], false);
  assert.equal(settings['less.validate'], false);
  assert.equal(settings['scss.validate'], false);
  assert.equal(settings['stylelint.configFile'], 'stylelint.editor.config.mjs');

  // The project has a Stylelint config, so the editor's file extends it and adds the rules.
  const editor = p.read('stylelint.editor.config.mjs');
  assert.ok(editor.includes(`import { designSystemConfig } from './${EDITOR_CONFIG}';`), editor);
  // It names the project root as its own folder, so the editor's working folder does not matter.
  assert.ok(editor.includes("designSystemConfig({ root: import.meta.dirname, extends: ['./"), editor);
  assert.match(editor, /extends: \['\.\/stylelint\.config\.mjs'\]/);
  assert.match(r.out, /Nothing was installed/);
  assert.match(r.out, /code --install-extension svelte\.svelte-vscode/);
  assert.equal(p.exists('.vscode/extensions.json'), true);
});

test('without a Stylelint config of its own, the setting points at the validator\'s editor config', async () => {
  const p = project({ files: { 'src/a.css': 'a {}\n' }, pkg: { devDependencies: { stylelint: '18.0.0' } } });
  const r = await p.run(['--editor', 'cursor']);
  assert.equal(r.code, 0, r.err);
  assert.equal(JSON.parse(p.read('.vscode/settings.json'))['stylelint.configFile'], EDITOR_CONFIG);
  assert.equal(p.exists('stylelint.editor.config.mjs'), false);
  assert.match(r.out, /cursor --install-extension stylelint\.vscode-stylelint/);
});

test('Antigravity gets the same files, and is pointed at its Extensions panel, not a command', async () => {
  const a = project({ files: { 'src/a.css': 'a {}\n' }, pkg: { devDependencies: { stylelint: '18.0.0' } } });
  const b = project({ files: { 'src/a.css': 'a {}\n' }, pkg: { devDependencies: { stylelint: '18.0.0' } } });
  const r = await a.run(['--editor', 'Antigravity']);
  assert.equal(r.code, 0, r.err);
  await b.run(['--editor', 'vscode']);
  for (const file of ['.vscode/settings.json', '.vscode/extensions.json']) assert.equal(a.read(file), b.read(file), file);
  assert.match(r.out, /in Antigravity and accept the offer to install the recommended extensions, or search for each in its Extensions panel: stylelint\.vscode-stylelint\./);
  assert.doesNotMatch(r.out, /--install-extension/);
});

test('existing editor files are merged into: nothing is removed or changed, comments stay', async () => {
  const extensions = [
    '{',
    '  // The team\'s picks',
    '  "recommendations": [',
    '    "eamodio.gitlens", // blame',
    '    "esbenp.prettier-vscode"',
    '  ],',
    '  "unwantedRecommendations": ["ms-vscode.vscode-typescript-next"]',
    '}',
    '',
  ].join('\n');
  const settings = [
    '{',
    '  /* editor */',
    '  "editor.tabSize": 4, // we use four',
    '  "css.validate": true,',
    '  "stylelint.validate": ["css", "scss"],',
    '  "files.exclude": { "**/.git": true },',
    '}',
    '',
  ].join('\n');
  const p = project({ ...SVELTE, files: { ...SVELTE.files, '.vscode/extensions.json': extensions, '.vscode/settings.json': settings } });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);

  const ext = p.read('.vscode/extensions.json');
  for (const line of extensions.split('\n').filter((l) => !l.includes('"esbenp.prettier-vscode"') && l.trim() !== '],')) {
    assert.ok(ext.includes(line), `kept: ${line}`);
  }
  assert.ok(ext.includes('// The team\'s picks') && ext.includes('// blame'));
  assert.deepEqual(readKey(ext, 'recommendations'), [
    'eamodio.gitlens',
    'esbenp.prettier-vscode',
    'svelte.svelte-vscode',
    'stylelint.vscode-stylelint',
    'dbaeumer.vscode-eslint',
  ]);
  assert.deepEqual(readKey(ext, 'unwantedRecommendations'), ['ms-vscode.vscode-typescript-next']);

  const set = p.read('.vscode/settings.json');
  assert.ok(set.includes('/* editor */') && set.includes('// we use four'));
  assert.equal(readKey(set, 'editor.tabSize'), 4);
  assert.equal(readKey(set, 'css.validate'), true, 'a setting the project has is not changed');
  assert.deepEqual(readKey(set, 'stylelint.validate'), ['css', 'scss', 'postcss', 'svelte']);
  assert.deepEqual(readKey(set, 'files.exclude'), { '**/.git': true });
  assert.equal(readKey(set, 'less.validate'), false);
  assert.match(r.out, /Note: \.vscode\/settings\.json: `css\.validate` is already set \(true\); left as it is\./);
});

test('a recommendation under unwantedRecommendations is not added', async () => {
  const p = project({ ...SVELTE, files: { ...SVELTE.files, '.vscode/extensions.json': '{ "unwantedRecommendations": ["esbenp.prettier-vscode"] }\n' } });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.ok(!readKey(p.read('.vscode/extensions.json'), 'recommendations').includes('esbenp.prettier-vscode'));
  assert.match(r.out, /esbenp\.prettier-vscode is under `unwantedRecommendations`/);
});

test('a file that is not valid JSON is left untouched, with the reason, and the exit code is 1', async () => {
  const broken = '{ "recommendations": [ "a.b" ,, ] }\n';
  const p = project({ ...SVELTE, files: { ...SVELTE.files, '.vscode/settings.json': broken } });
  const r = await p.run();
  assert.equal(r.code, 1);
  assert.equal(p.read('.vscode/settings.json'), broken);
  assert.match(r.err, /\.vscode\/settings\.json was left untouched: it could not be read as JSON/);
  assert.match(r.err, /"stylelint\.validate"/, 'it says what to add by hand');
  assert.equal(p.exists('stylelint.editor.config.mjs'), false, 'the file that setting points at is not written either');
  assert.ok(p.exists('.vscode/extensions.json'), 'the other file is still written');
});

test('--dry-run shows what would change and writes nothing', async () => {
  const p = project(SVELTE);
  const r = await p.run(['--dry-run']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Would create \.vscode\/extensions\.json:/);
  assert.match(r.out, /\+ recommendations: \["svelte\.svelte-vscode"/);
  assert.match(r.out, /Would create \.vscode\/settings\.json:/);
  assert.match(r.out, /Would create stylelint\.editor\.config\.mjs:/);
  assert.match(r.out, /dry run/);
  assert.equal(p.exists('.vscode'), false);
  assert.equal(p.exists('stylelint.editor.config.mjs'), false);
});

test('running it twice changes nothing the second time', async () => {
  const p = project(SVELTE);
  await p.run();
  const before = ['.vscode/extensions.json', '.vscode/settings.json', 'stylelint.editor.config.mjs'].map((f) => p.read(f));
  const again = await p.run();
  assert.equal(again.code, 0);
  assert.match(again.out, /Nothing to change/);
  assert.doesNotMatch(again.out, /already set/, 'its own earlier settings are not news');
  assert.deepEqual(['.vscode/extensions.json', '.vscode/settings.json', 'stylelint.editor.config.mjs'].map((f) => p.read(f)), before);
});

test('several apps: file types are counted per app, and an ESLint config in a subfolder sets its working folder', async () => {
  const p = project({
    config: { apps: [{ name: 'web', path: 'web/src' }, { name: 'docs', path: 'docs/src' }] },
    files: {
      'web/src/App.vue': '<template><p /></template>\n',
      'docs/src/page.astro': '---\n---\n<p />\n',
      'docs/src/page.mdx': '# hi\n',
      'web/eslint.config.js': 'export default [];\n',
      'web/package.json': JSON.stringify({ dependencies: { tailwindcss: '4.0.0' } }),
    },
  });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /web \(web\/src\): \.vue 1/);
  assert.match(r.out, /docs \(docs\/src\): \.astro 1, \.mdx 1/);
  assert.deepEqual(readKey(p.read('.vscode/extensions.json'), 'recommendations'), [
    'Vue.volar',
    'astro-build.astro-vscode',
    'unifiedjs.vscode-mdx',
    'bradlc.vscode-tailwindcss',
    'dbaeumer.vscode-eslint',
  ]);
  assert.deepEqual(readKey(p.read('.vscode/settings.json'), 'eslint.workingDirectories'), ['./web']);
  assert.equal(readKey(p.read('.vscode/settings.json'), 'stylelint.validate'), undefined, 'no Stylelint, no Stylelint settings');
  assert.match(r.out, /Stylelint is not installed/);
});

test('the editor config follows the validator: customized, then back to the package\'s', async () => {
  // With a Stylelint config of the project's own: the import in stylelint.editor.config.mjs moves.
  const p = project(SVELTE);
  await p.run();
  p.write(CUSTOM_CONFIG, 'export default {};\n');
  const custom = await p.run();
  assert.equal(custom.code, 0, custom.err);
  assert.match(custom.out, /Changed stylelint\.editor\.config\.mjs:\n {2}\+ imports \.uxagent\/customizations\/scripts\/design-validator\/editor-config\.mjs/);
  assert.ok(p.read('stylelint.editor.config.mjs').includes(`from './${CUSTOM_CONFIG}';`));
  assert.match(p.read('stylelint.editor.config.mjs'), /extends: \['\.\/stylelint\.config\.mjs'\]/, 'the rest of the file stays');
  assert.equal(readKey(p.read('.vscode/settings.json'), 'stylelint.configFile'), 'stylelint.editor.config.mjs');
  assert.match((await p.run()).out, /Nothing to change/);

  fs.rmSync(path.join(p.root, '.uxagent/customizations'), { recursive: true });
  const back = await p.run();
  assert.match(back.out, /\+ imports node_modules\/uxagent\/scripts\/design-validator\/editor-config\.mjs/);
  assert.ok(p.read('stylelint.editor.config.mjs').includes(`from './${EDITOR_CONFIG}';`));

  // Without one, the setting itself moves, and a comment in the file stays.
  const q = project({ files: { 'src/a.css': 'a {}\n', '.vscode/settings.json': `{\n  // ours\n  "stylelint.configFile": "${EDITOR_CONFIG}"\n}\n` }, pkg: { devDependencies: { stylelint: '18.0.0' } } });
  q.write(CUSTOM_CONFIG, 'export default {};\n');
  const moved = await q.run();
  assert.equal(moved.code, 0, moved.err);
  assert.equal(readKey(q.read('.vscode/settings.json'), 'stylelint.configFile'), CUSTOM_CONFIG);
  assert.match(q.read('.vscode/settings.json'), /\/\/ ours/);
  assert.match(moved.out, /stylelint\.configFile: "\.uxagent\/customizations\/scripts\/design-validator\/editor-config\.mjs" \(was "node_modules\/uxagent\/scripts\/design-validator\/editor-config\.mjs"\)/);
  assert.doesNotMatch(moved.out, /already set/);

  // A setting from before scripts ran from the package named the same file somewhere else.
  const old = project({ files: { 'src/a.css': 'a {}\n', '.vscode/settings.json': '{ "stylelint.configFile": ".uxagent/scripts/design-validator/editor-config.mjs" }\n' }, pkg: { devDependencies: { stylelint: '18.0.0' } } });
  await old.run();
  assert.equal(readKey(old.read('.vscode/settings.json'), 'stylelint.configFile'), EDITOR_CONFIG);
});

test('uxagent installed in a folder above (a monorepo) is found, and one installed nowhere is said', async () => {
  const p = project({ files: { 'src/a.css': 'a {}\n' }, pkg: { devDependencies: { stylelint: '18.0.0' } }, editorConfig: false });
  const none = await p.run();
  assert.equal(none.code, 0, none.err);
  assert.equal(readKey(p.read('.vscode/settings.json'), 'stylelint.configFile'), undefined);
  assert.match(none.out, /uxagent is not installed in this project \(no `node_modules\/uxagent`\)/);

  const mono = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-editor-mono-'));
  fs.mkdirSync(path.join(mono, 'node_modules/uxagent/scripts/design-validator'), { recursive: true });
  fs.writeFileSync(path.join(mono, EDITOR_CONFIG), 'export default {};\n');
  fs.cpSync(p.root, path.join(mono, 'apps/web'), { recursive: true });
  const out = [];
  assert.equal(await cli([], { cwd: path.join(mono, 'apps/web'), out: (l) => out.push(l), err: (l) => out.push(l) }), 0, out.join('\n'));
  assert.equal(readKey(fs.readFileSync(path.join(mono, 'apps/web/.vscode/settings.json'), 'utf8'), 'stylelint.configFile'), `../../${EDITOR_CONFIG}`);
});

test('an existing stylelint.configFile is left as it is', async () => {
  const p = project({ ...SVELTE, files: { ...SVELTE.files, '.vscode/settings.json': '{ "stylelint.configFile": "tools/stylelint.js" }\n' } });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.equal(readKey(p.read('.vscode/settings.json'), 'stylelint.configFile'), 'tools/stylelint.js');
  assert.equal(p.exists('stylelint.editor.config.mjs'), false);
  assert.match(r.out, /`stylelint\.configFile` is already set/);
});

test('an editor file of the project\'s own that is not ours is never overwritten', async () => {
  const mine = 'export default { rules: {} };\n';
  const p = project({ ...SVELTE, files: { ...SVELTE.files, 'stylelint.editor.config.mjs': mine } });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.equal(p.read('stylelint.editor.config.mjs'), mine);
  assert.equal(readKey(p.read('.vscode/settings.json'), 'stylelint.configFile'), undefined);
  assert.match(r.out, /stylelint\.editor\.config\.mjs already exists and does not use/);
});

test('no app yet, an unsupported editor, and no project each say so and write nothing', async () => {
  const none = project({ config: { apps: [] } });
  const r = await none.run();
  assert.equal(r.code, 0);
  assert.match(r.out, /no app is recorded/);
  assert.equal(none.exists('.vscode'), false);

  const jb = await project(SVELTE).run(['--editor', 'webstorm']);
  assert.equal(jb.code, 2);
  assert.match(jb.err, /`webstorm` is none of them/);

  const out = await cli([], { cwd: fs.mkdtempSync(path.join(os.tmpdir(), 'ds-editor-none-')), out() {}, err() {} });
  assert.equal(out, 2);
});

test('a string JSON does not accept leaves the file untouched too, without a crash', async () => {
  // Each closes its quotes, so only JSON's own rules for a string refuse it: a tab typed
  // inside a key, an escape that does not exist, and the same in a value.
  for (const broken of ['{ "editor.tab\tSize": 2 }\n', '{ "a\\x": 1 }\n', '{ "a": "one\ttwo" }\n', '{ "stylelint.configFile": "bad\\qescape" }\n', '{ "a": ["\\u12"] }\n']) {
    const p = project({ ...SVELTE, files: { ...SVELTE.files, '.vscode/settings.json': broken } });
    const r = await p.run();
    assert.equal(r.code, 1, JSON.stringify(broken));
    assert.equal(p.read('.vscode/settings.json'), broken);
    assert.match(r.err, /\.vscode\/settings\.json was left untouched: it could not be read as JSON \(a string holds a character or an escape that JSON does not allow \(at character \d+\)\)/);
    assert.equal(p.exists('stylelint.editor.config.mjs'), false);
    assert.ok(p.exists('.vscode/extensions.json'), 'the other file is still written');
  }
  assert.throws(() => applyOps('{ "a\\x": 1 }', [{ op: 'set', key: 'b', value: 1 }]), JsoncError);
  assert.throws(() => readKey('{ "a": "x\ty" }', 'a'), JsoncError);
});

test('jsonc: new properties and items go in without disturbing anything around them', () => {
  const cases = [
    ['', '{\n  "a": 1\n}\n'],
    ['{}', '{\n  "a": 1\n}'],
    ['{ "x": 0 }', '{ "x": 0, "a": 1 }'],
    ['{\n  "x": 0 // zero\n}', '{\n  "x": 0, // zero\n  "a": 1\n}'],
    ['{\n  "x": 0,\n}', '{\n  "x": 0,\n  "a": 1\n}'],
    ['{\r\n  "x": 0\r\n}', '{\r\n  "x": 0,\r\n  "a": 1\r\n}'],
  ];
  for (const [before, after] of cases) assert.equal(applyOps(before, [{ op: 'set', key: 'a', value: 1 }]).text, after, JSON.stringify(before));
  assert.equal(applyOps('{"l": []}', [{ op: 'union', key: 'l', values: ['a', 'b'] }]).text, '{"l": ["a", "b"]}');
  assert.equal(applyOps('{"l": ["a"]}', [{ op: 'union', key: 'l', values: ['a', 'b'] }]).text, '{"l": ["a", "b"]}');
  assert.throws(() => applyOps('// only a comment\n', [{ op: 'set', key: 'a', value: 1 }]), JsoncError);
  assert.throws(() => applyOps('[1]', [{ op: 'set', key: 'a', value: 1 }]), JsoncError);
  const notList = applyOps('{"l": 3}', [{ op: 'union', key: 'l', values: ['a'] }]);
  assert.equal(notList.text, '{"l": 3}');
  assert.match(notList.notes[0], /not a list/);
});
