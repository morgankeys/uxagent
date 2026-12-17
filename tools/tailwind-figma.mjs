#!/usr/bin/env node
// Writes scripts/design-tokens/tailwind-figma.json: the exact Figma value of every variable in
// the shadcn starter's `Tailwind` collection, beside the installed Tailwind's value for it.
// The token build and the validator's `primitive-drift` compare a project's Figma values with
// this mapping exactly, so the rounding in the starter's Figma file is the reference (a plain
// OKLCH-to-sRGB conversion is off by one in some channels; UXA-29).
//
//   node tools/tailwind-figma.mjs [Tailwind.tokens.json]
//
// The input is the starter file's `Tailwind` collection, exported from Figma (Variables >
// Export, one mode: `Value`), kept in tools/tailwind-figma/. After a Tailwind upgrade: update
// the Figma file's Tailwind collection, export it over that file, install the new tailwindcss
// as a dev dependency, and run this again. Not shipped.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTailwindTheme, tailwindTarget } from '../scripts/design-tokens/tailwind.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const input = path.resolve(process.argv[2] ?? path.join(ROOT, 'tools/tailwind-figma/Tailwind.tokens.json'));
const out = path.join(ROOT, 'scripts/design-tokens/tailwind-figma.json');

const installed = readTailwindTheme(ROOT);
if (!installed) {
  console.error('tailwind-figma: tailwindcss is not installed here. Run `npm ci` first.');
  process.exit(2);
}

const hex = (v) => {
  const rgb = v.components.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
  const alpha = v.alpha ?? 1;
  return `#${rgb}${alpha < 1 ? Math.round(alpha * 255).toString(16).padStart(2, '0') : ''}`.toUpperCase();
};

const values = {};
const problems = [];
(function walk(node, trail) {
  if (!node || typeof node !== 'object') return;
  if ('$value' in node) {
    const figmaPath = trail.join('/');
    const target = tailwindTarget(trail);
    if (!target) return problems.push(`${figmaPath}: no Tailwind variable has this name.`);
    const figma = node.$type === 'color' ? hex(node.$value) : node.$value;
    const tailwind = target.variable ? installed.decls[target.variable] ?? null : target.css;
    if (target.variable && tailwind === null) problems.push(`${figmaPath}: Tailwind ${installed.version} has no ${target.variable}.`);
    values[figmaPath] = { variable: target.variable ?? null, figma, tailwind };
    return;
  }
  for (const [k, v] of Object.entries(node)) if (!k.startsWith('$')) walk(v, [...trail, k]);
})(JSON.parse(fs.readFileSync(input, 'utf8')), []);

if (problems.length) {
  console.error(`tailwind-figma: ${problems.length} problem${problems.length === 1 ? '' : 's'}:\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
const json = {
  $comment: 'Written by tools/tailwind-figma.mjs from the shadcn starter\'s Figma file. Each Figma path in the Tailwind collection: the Tailwind variable it is, its exact Figma value, and Tailwind\'s value. Do not edit by hand.',
  tailwind: installed.version,
  values,
};
fs.writeFileSync(out, `${JSON.stringify(json, null, 2)}\n`);
console.log(`tailwind-figma: wrote ${path.relative(ROOT, out)}: ${Object.keys(values).length} values, Tailwind ${installed.version}.`);
