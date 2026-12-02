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

// Where a component's template file goes: next to its code, named after the registry row.
export function mappingPath(codePath, name, ext) {
  return path.posix.join(path.posix.dirname(codePath), `${name}${ext}`);
}

// The text of the scaffold. `row` is a registry row, `mapping` its property mappings.
export function scaffold({ row, mapping = [], codePath }) {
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
    `  example: figma.code\`<${row.name}${props.length ? ` ${props.join(' ')}` : ''} />\`,`,
    `  imports: [${str(['import', row.name, 'from', `"${codePath}"`].join(' '))}],`,
    `  id: ${str(kebab(row.name))},`,
    '  metadata: { nestable: true },',
    '}',
    '',
  );
  return lines.join('\n');
}
