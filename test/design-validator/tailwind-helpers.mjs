// Projects for the Tailwind checks: an app at `src/` whose package.json lists tailwindcss,
// whose global stylesheet imports it, with this repo's Tailwind 4 linked into the project's
// node_modules (the validator loads it from the app's folder, as in a real project).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeProject } from './helpers.mjs';

export const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// Links packages from this repo's node_modules into the project's.
export function linkPackages(root, names = ['tailwindcss', '@tailwindcss/node', 'tw-animate-css']) {
  for (const name of names) {
    const to = path.join(root, 'node_modules', name);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.symlinkSync(path.join(PKG, 'node_modules', name), to, 'dir');
  }
}

// A theme in the global stylesheet, as a project without the engine writes one: `bg-primary`
// and `rounded-md` read it.
export const GLOBAL_CSS = `@import "tailwindcss";
@import "tw-animate-css";
@custom-variant dark (&:is(.dark *));
@theme inline {
  --color-primary: var(--ds-color-primary);
  --color-surface: var(--ds-color-surface);
  --radius-md: var(--ds-shape-sm);
}
`;

// files: { 'src/App.tsx': '…' }. `config` is merged into `validate`; `tailwind` into
// `validate.tailwind` (class checks on by default here, since there is no engine).
export function tailwindProject(files = {}, { config = {}, tailwind = {}, root = {}, link = true, css = GLOBAL_CSS, manifest } = {}) {
  const p = makeProject(
    { 'package.json': JSON.stringify({ name: 'app', devDependencies: { tailwindcss: '4.3.5' } }), 'src/index.css': css, ...files },
    {
      config: { include: null, globalStylesheets: ['src/index.css'], allowedVariables: [], ...config, tailwind: { classes: true, ...tailwind } },
      root: { apps: [{ name: 'web', path: 'src' }], ...root },
      ...(manifest ? { manifest } : {}),
    },
  );
  if (link) linkPackages(p.root);
  return p;
}

export const classFindings = (r) => r.deviations
  .filter((d) => ['primitive-class', 'arbitrary-value', 'off-scale-spacing', 'dark-variant-on-semantic', 'unknown-class'].includes(d.rule))
  .map((d) => `${d.rule} ${d.detail.match(/^`([^`]+)`/)[1]}`)
  .sort();

// A project on the shadcn starter's theme: its tokens config, its Figma export (Theme.zip),
// and the theme the token build writes from it, imported by the global stylesheet. `zip`
// replaces the export; `build: false` leaves the theme unbuilt.
export const STARTER = JSON.parse(fs.readFileSync(path.join(PKG, 'starters/shadcn/starter.json'), 'utf8'));
export const STARTER_ZIP = path.join(PKG, 'starters/shadcn/seeds/design-system/tokens/Theme.zip');
export const STARTER_STYLES = path.join(PKG, 'starters/shadcn/seeds/design-system/tokens/styles.json');
export const STARTER_SUPPLEMENTAL = path.join(PKG, 'starters/shadcn/stacks/react/seeds/design-system/supplemental/shadcn.css');
export const STARTER_CSS = `@import "tailwindcss";
@import "tw-animate-css";
@import "../design-system/supplemental/shadcn.css";
@import "../design-system/tokens/theme.css";
@custom-variant dark (&:is(.dark *));
`;

export function starterProject(files = {}, { config = {}, tailwind = {}, zip, build = true, css = STARTER_CSS } = {}) {
  const p = tailwindProject(files, {
    config: { manifest: null, ...STARTER.config.validate, ...config },
    tailwind: { classes: null, ...tailwind },
    root: { tokens: STARTER.config.tokens },
    css,
    manifest: null,
  });
  fs.mkdirSync(path.join(p.root, 'design-system/tokens'), { recursive: true });
  fs.mkdirSync(path.join(p.root, 'design-system/supplemental'), { recursive: true });
  fs.copyFileSync(STARTER_SUPPLEMENTAL, path.join(p.root, 'design-system/supplemental/shadcn.css'));
  fs.writeFileSync(path.join(p.root, 'design-system/tokens/Theme.zip'), zip ?? fs.readFileSync(STARTER_ZIP));
  fs.copyFileSync(STARTER_STYLES, path.join(p.root, 'design-system/tokens/styles.json'));
  if (build) p.tokens();
  return p;
}
