// Supplemental styles: CSS in design-system/supplemental/ is part of the design system. The
// validator never checks it, and code may use the variables it defines, and only those.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { details, makeProject } from './helpers.mjs';

const MOTION = `/* --in-a-comment: 1; */
@property --shimmer-angle { syntax: "<angle>"; inherits: true; initial-value: 20deg; }
@utility shimmer {
  --shimmer-speed: 2s;
  color: #fff;
  padding: calc(var(--only-read) * 3px);
}
`;

test('variables a supplemental stylesheet defines are known, and ones it only reads are not', async () => {
  const files = {
    'src/card.module.css': `.card {
  --shimmer-speed: 1s;
  rotate: var(--shimmer-angle);
  animation-duration: var(--shimmer-speed);
  transition-duration: var(--only-read);
  animation-delay: var(--in-a-comment);
}
`,
  };
  const without = await makeProject(files).run();
  assert.equal(details(without.deviations, 'non-token-variable').length, 5);
  const r = await makeProject({ ...files, 'design-system/supplemental/motion/shimmer.css': MOTION }).run();
  const found = details(r.deviations, 'non-token-variable').join('\n');
  assert.equal(details(r.deviations, 'non-token-variable').length, 2, found);
  assert.match(found, /--only-read/);
  assert.match(found, /--in-a-comment/);
});

test('a supplemental stylesheet is not checked, even when the scanned files include it', async () => {
  const config = { include: ['src/**/*.css', 'design-system/**/*.css'] };
  const r = await makeProject({ 'design-system/supplemental/shimmer.css': MOTION, 'design-system/other.css': '.x { color: #fff; }\n' }, { config }).run();
  assert.deepEqual([...new Set(r.deviations.map((d) => d.file))], ['design-system/other.css']);
});
