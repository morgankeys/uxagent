// What the project has that an editor needs to know about: the file types in each app's
// folder, and the linters installed or configured for them. Reads files; writes nothing.
// Node built-ins only.
import fs from 'node:fs';
import path from 'node:path';

const SKIP = new Set(['node_modules', 'dist', 'build', 'out', 'coverage', 'target', 'vendor']);
const LIMIT = 50000;

const CONFIG_FILES = {
  stylelint: ['stylelint.config.mjs', 'stylelint.config.js', 'stylelint.config.cjs', '.stylelintrc', '.stylelintrc.json', '.stylelintrc.yaml', '.stylelintrc.yml', '.stylelintrc.js', '.stylelintrc.cjs', '.stylelintrc.mjs'],
  eslint: ['eslint.config.js', 'eslint.config.mjs', 'eslint.config.cjs', 'eslint.config.ts', '.eslintrc', '.eslintrc.json', '.eslintrc.js', '.eslintrc.cjs', '.eslintrc.yaml', '.eslintrc.yml'],
  prettier: ['prettier.config.js', 'prettier.config.mjs', 'prettier.config.cjs', '.prettierrc', '.prettierrc.json', '.prettierrc.yaml', '.prettierrc.yml', '.prettierrc.js', '.prettierrc.cjs', '.prettierrc.mjs', '.prettierrc.toml'],
};

const posix = (p) => p.split(path.sep).join('/');

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
}

// The file extensions under `dir` with a count each, dependency and build folders and
// dot-folders skipped.
export function countExtensions(dir) {
  const counts = {};
  let seen = 0;
  const walk = (current) => {
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (seen > LIMIT) return;
      if (e.name.startsWith('.')) continue;
      if (e.isDirectory()) {
        if (!SKIP.has(e.name)) walk(path.join(current, e.name));
      } else if (e.isFile()) {
        seen++;
        const ext = path.extname(e.name).toLowerCase();
        if (ext) counts[ext] = (counts[ext] ?? 0) + 1;
      }
    }
  };
  walk(dir);
  return counts;
}

// The folders from an app's folder up to the project root, innermost first (root-relative,
// `.` is the root): where its package.json and linter configs can be.
const ancestors = (appPath) => {
  const out = [];
  let dir = path.posix.normalize(posix(appPath));
  while (dir && dir !== '.') {
    out.push(dir);
    dir = path.posix.dirname(dir);
  }
  out.push('.');
  return out;
};

// { apps: [{ name, path, exists, extensions }], extensions, packages: Set, tools }
// where `tools[name]` is { installed, configs: [root-relative file], inPackageJson }.
export function detect(root, apps) {
  const folders = new Set(['.']);
  const found = apps.map((app) => {
    const abs = path.resolve(root, app.path);
    ancestors(app.path).forEach((f) => folders.add(f));
    return { name: app.name, path: app.path, exists: fs.existsSync(abs), extensions: countExtensions(abs) };
  });

  const extensions = {};
  for (const app of found) for (const [ext, n] of Object.entries(app.extensions)) extensions[ext] = (extensions[ext] ?? 0) + n;

  const packages = new Set();
  const packageJsonKeys = new Set();
  for (const folder of folders) {
    const pkg = readJson(path.join(root, folder, 'package.json'));
    if (!pkg) continue;
    for (const field of ['dependencies', 'devDependencies', 'peerDependencies']) {
      for (const name of Object.keys(pkg[field] ?? {})) packages.add(name);
    }
    for (const key of ['stylelint', 'eslintConfig', 'prettier']) if (pkg[key]) packageJsonKeys.add(key);
  }

  const tools = {};
  for (const [name, files] of Object.entries(CONFIG_FILES)) {
    const configs = [];
    for (const folder of folders) {
      for (const file of files) {
        const rel = folder === '.' ? file : `${folder}/${file}`;
        if (fs.existsSync(path.join(root, rel))) configs.push(rel);
      }
    }
    const key = { stylelint: 'stylelint', eslint: 'eslintConfig', prettier: 'prettier' }[name];
    tools[name] = { installed: packages.has(name), configs, inPackageJson: packageJsonKeys.has(key) };
  }
  return { apps: found, extensions, packages, tools };
}
