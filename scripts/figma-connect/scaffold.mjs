// Writes a starting Code Connect template file for one registry row. The file is a
// scaffold: the URL, the source, the imports line, and one getEnum per property mapping
// come from the registry; the agent checks each against the Figma component and the code
// component's real props before the project's `connect` command validates it.
import path from 'node:path';

export const MAPPING_EXTENSIONS = ['.figma.ts', '.figma.js', '.figma.tsx', '.figma.jsx'];

const camel = (s) => {
  const words = s.replace(/^data-/, '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  const out = words.map((w, i) => (i ? w[0].toUpperCase() + w.slice(1) : w[0].toLowerCase() + w.slice(1))).join('');
  return /^[A-Za-z_$]/.test(out) ? out : `prop${out}`;
};
const kebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
const str = (s) => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;

const pascal = (s) => s.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('');

// What a code file is called: its name without the extension, or for an index file its
// folder's name.
export function codeStem(codePath) {
  const base = path.posix.basename(codePath).replace(/\.[^.]+$/, '');
  const folder = path.posix.basename(path.posix.dirname(codePath));
  return base === 'index' && folder && folder !== '.' ? folder : base;
}

// Where a component's template file goes: next to its code file and named after it
// (Button.figma.ts beside Button.tsx, alert-dialog.figma.ts beside alert-dialog.tsx). The
// registry's name is a label, which may hold a space or a slash, so it is never part of
// the path.
export function mappingPath(codePath, ext) {
  return path.posix.join(path.posix.dirname(codePath), `${codeStem(codePath)}${ext}`);
}

const SCRIPT_FILE = /\.[cm]?[jt]sx?$/i;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const key = (s) => s.replace(/[^A-Za-z0-9]/g, '').toLowerCase();

// The name the template's JSX and import line use for the component: { name, named }.
// It is always a valid identifier, which the registry's name need not be. From the code
// file's text (`source`, for a script file): the export called what the file or the
// registry row is called, in any case, or else its default export's name. Otherwise the
// registry's name when that is an identifier already (`Button`), and if not, the file's
// name in PascalCase. `named` says the import needs braces.
export function componentIdentifier({ codePath, rowName, source = '' }) {
  const stem = codeStem(codePath);
  if (SCRIPT_FILE.test(codePath)) {
    const named = [...source.matchAll(/^\s*export\s+(?:declare\s+)?(?:async\s+)?(?:function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
    for (const m of source.matchAll(/^\s*export\s*\{([^}]*)\}/gm)) {
      for (const part of m[1].split(',')) {
        const name = part.trim().split(/\s+as\s+/).at(-1).trim();
        if (IDENTIFIER.test(name) && name !== 'default') named.push(name);
      }
    }
    const wanted = new Set([key(stem), key(rowName)]);
    const hit = named.find((n) => wanted.has(key(n)));
    if (hit) return { name: hit, named: true };
    const byDefault = /^\s*export\s+default\s+(?:(?:async\s+)?(?:function\*?|class)\s+)?([A-Za-z_$][\w$]*)/m.exec(source)?.[1];
    if (byDefault && !['function', 'class', 'async', 'new'].includes(byDefault)) return { name: byDefault, named: false };
  }
  if (IDENTIFIER.test(rowName)) return { name: rowName, named: false };
  const name = pascal(stem);
  return { name: /^[A-Za-z_$]/.test(name) ? name : `Component${name}`, named: false };
}

// The text of the scaffold. `row` is a registry row, `mapping` its property mappings, and
// `source` the code file's text.
export function scaffold({ row, mapping = [], codePath, source = '' }) {
  const component = componentIdentifier({ codePath, rowName: row.name, source });
  const lines = [
    `// url=${row.figma}`,
    `// source=${codePath}`,
    `// component=${row.name}`,
    `// Scaffolded by \`npx uxagent figma-connect ${row.name}\` from the component registry.`,
    '// Before it is done: check each property against the Figma component and the props of',
    '// the code component, fix the import to the path this project uses, then run the',
    "// project's `connect` command. Template API: https://developers.figma.com/docs/code-connect/template-api/",
    // The template's first import (built from parts so no tool reads it as this file's).
    `import figma from ${"'"}figma${"'"}`,
    '',
    'const instance = figma.selectedInstance',
    '',
  ];
  const props = [];
  const used = new Set();
  for (const m of mapping) {
    let name = camel(m.codeAttribute || m.figmaProperty);
    while (used.has(name)) name += '2';
    used.add(name);
    const attr = m.codeAttribute.replace(/^data-/, '') || name;
    lines.push(`// ${m.figmaProperty} → ${m.codeAttribute || '(no code attribute in the registry)'}`);
    if (m.figmaValues.length && m.figmaValues.length === m.codeValues.length) {
      const pairs = m.figmaValues.map((v, i) => `${str(v)}: ${str(m.codeValues[i])}`).join(', ');
      lines.push(`const ${name} = instance.getEnum(${str(m.figmaProperty)}, { ${pairs} })`);
    } else {
      lines.push('// TODO: the registry lists a different number of Figma and code values; map them by hand.');
      lines.push(`const ${name} = instance.getString(${str(m.figmaProperty)})`);
    }
    props.push(`${attr}="\${${name}}"`);
  }
  if (!mapping.length) lines.push('// The registry has no property mapping for this component: add one per Figma property.');
  lines.push(
    '',
    'export default {',
    `  example: figma.code\`<${component.name}${props.length ? ` ${props.join(' ')}` : ''} />\`,`,
    `  imports: [${str(['import', component.named ? `{ ${component.name} }` : component.name, 'from', `"${codePath}"`].join(' '))}],`,
    `  id: ${str(kebab(row.name))},`,
    '  metadata: { nestable: true },',
    '}',
    '',
  );
  return lines.join('\n');
}
