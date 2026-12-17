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
