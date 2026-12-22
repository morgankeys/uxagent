// uxagent's edits to the shadcn copies (tools/refresh-shadcn.mjs, THEME_EDITS): every value
// the copies use comes from the starter's theme (UXA-29, decisions 2 and 6).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { THEME_EDITS, applyThemeEdits } from '../../tools/refresh-shadcn.mjs';

const UI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../starters/shadcn/stacks/react/files/src/components/ui');

test('a class is replaced whole, with its variants kept, and a dropped class leaves no gap', () => {
  const src = `const a = "focus-visible:ring-[3px] ring-3 bg-black/50 ring-[3px]x text-white/80";\nconst b = cva("x *:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.93_calc(c*0.4)_h)] dark:*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.3_calc(c*0.4)_h)] y");\n`;
  const { text, used } = applyThemeEdits(src);
  assert.equal(text, `const a = "focus-visible:ring-focus ring-focus bg-overlay ring-[3px]x text-white/80";\nconst b = cva("x *:data-[slot=bubble-content]:bg-bubble-primary y");\n`);
  assert.ok(used.has('ring-[3px]') && used.has('ring-3') && used.has('bg-black/50'));
  assert.ok(!used.has('text-white'));
});

test('the pinned copies have every edit applied', () => {
  for (const f of fs.readdirSync(UI)) {
    const source = fs.readFileSync(path.join(UI, f), 'utf8');
    assert.equal(applyThemeEdits(source).text, source, `${f} has a class THEME_EDITS replaces`);
  }
  assert.ok(THEME_EDITS.length > 0);
});

// cn() merges conflicting classes, and drops one it can't place in a group (it read
// `ring-focus` as a ring colour beside `ring-ring/50`). The starter's lib/utils.ts tells it
// the theme's names. For every class string in each copy, alone and paired with each other
// string in the same file (as cva joins a base and a variant), cn() with that config must
// keep what cn() kept from shadcn's original classes, edited.
test('cn() keeps every theme class it kept before the edits', async () => {
  const { cn } = await import('cn');
  const { createCn } = await import('cn/config');
  const utils = fs.readFileSync(path.join(UI, '../../lib/utils.ts'), 'utf8');
  const config = JSON.parse(/const theme = (\{[\s\S]*?\n\})/.exec(utils)[1]);
  const themed = createCn({ extend: config });
  const reverse = (s) => {
    let out = s;
    for (const [from, to] of THEME_EDITS) {
      if (!to) continue;
      const re = new RegExp(`(^|[\\s:])${to.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}(?=\\s|$)`, 'g');
      if (re.test(out) && (from !== 'ring-3')) out = out.replace(re, (_m, pre) => `${pre}${from}`);
    }
    return out;
  };
  const set = (s) => new Set(s.split(/\s+/).filter(Boolean));
  const failures = [];
  for (const f of fs.readdirSync(UI)) {
    const source = fs.readFileSync(path.join(UI, f), 'utf8');
    const strings = [...source.matchAll(/"([^"\n]*\s[^"\n]*)"/g)].map((m) => m[1]);
    const edited = strings.filter((s) => reverse(s) !== s);
    for (const s of edited) {
      for (const other of ['', ...strings]) {
        if (other === s) continue;
        const now = `${other} ${s}`.trim();
        const before = reverse(now);
        const expected = set(applyThemeEdits(` ${cn(before)} `).text);
        const actual = set(themed(now));
        const lost = [...expected].filter((c) => !actual.has(c));
        if (lost.length) failures.push(`${f}: cn() drops ${lost.join(', ')} from "${now}"`);
      }
    }
  }
  assert.deepEqual([...new Set(failures)].slice(0, 10), []);
});
