// The validator contract's rules as Stylelint rules (`ds/<rule id>`). Each rule takes
// `[true, { root: '<absolute path of the project root>' }]`, and `inline: true` when the
// CSS it reads was built from an inline style in JSX (inline-styles.mjs). Contract:
// design-in-code.md in agents/reference/ ("Validator contract", "Token usage",
// "Scoping: global or component", "Inline styles in JSX").
// Rule ids are matched by the backlog's rationale
// carry-forward: never rename one.
import fs from 'node:fs';
import path from 'node:path';
import stylelint from 'stylelint';
import selectorParser from 'postcss-selector-parser';
import {
  INLINE_OPEN_SELECTOR,
  bareThemeDetail,
  bareThemeName,
  classify,
  groupFor,
  isAllowedVariable,
  isExempt,
  isNamespaceVar,
  isTailwindPrimitive,
  loadSettings,
  restrictingScopes,
  tokenOf,
} from './settings.mjs';
import { tokenPattern } from './lib/patterns.mjs';
import {
  literalColors,
  normalize,
  rawLengths,
  rawNumbersOrKeywords,
  stringify,
  varNames,
  parse,
} from './lib/values.mjs';

const plugins = [];
const code = (s) => `\`${s}\``;

// `kinds` are the kinds of file a rule runs on (see `classify` in settings.mjs), plus
// `inline`: CSS built from an inline style in JSX, where the file is the JSX file.
function defineRule(id, check, { kinds = ['global', 'component', 'stylesheet', 'inline'] } = {}) {
  const ruleName = `ds/${id}`;
  const rule = (primary, secondary) => (root, result) => {
    if (!primary || !secondary?.root) return;
    const settings = loadSettings(secondary.root);
    const file = root.source?.input?.file;
    if (!file) return;
    const info = secondary.inline ? { rel: classify(settings, file).rel, kind: 'inline' } : classify(settings, file);
    if (!kinds.includes(info.kind) || isExempt(settings, info.rel, id)) return;
    const report = (node, detail) =>
      stylelint.utils.report({ ruleName, result, node, message: `${detail} (${ruleName})` });
    check(root, { settings, info, report, result });
  };
  rule.ruleName = ruleName;
  rule.messages = {};
  plugins.push(stylelint.createPlugin(ruleName, rule));
}

const isCustomProperty = (decl) => decl.prop.startsWith('--');
const inKeyframes = (node) => {
  for (let p = node.parent; p; p = p.parent) {
    if (p.type === 'atrule' && /keyframes$/i.test(p.name)) return true;
  }
  return false;
};
const declText = (decl) => `${decl.prop}: ${normalize(decl.value)}`;

// At-rules whose declarations are descriptors (defining a font or a property), not styles.
const DESCRIPTOR_AT_RULES = /^(font-face|property|counter-style|font-feature-values|font-palette-values|page)$/i;

function eachDecl(root, fn) {
  root.walkDecls((decl) => {
    if (decl.parent?.type === 'atrule' && DESCRIPTOR_AT_RULES.test(decl.parent.name)) return;
    fn(decl, decl.prop.toLowerCase());
  });
}

// ---- Validator contract: values -------------------------------------------------------

const COLOR_PROP = /^(color|fill|stroke|caret-color|accent-color|scrollbar-color|box-shadow|text-shadow|filter|backdrop-filter|-webkit-text-fill-color|.*-color|background.*|border.*|outline.*|column-rule.*|text-decoration.*|text-emphasis.*)$/;
// `grid-gap` and its longhands are the old names of the gap properties, which browsers
// still read.
const SPACING_PROP = /^(margin(-.+)?|padding(-.+)?|(grid-)?(row-|column-)?gap)$/;
const RADIUS_PROP = /^border(-.+)?-radius$/;

defineRule('hardcoded-color', (root, { settings, report }) =>
  eachDecl(root, (decl, prop) => {
    if (isCustomProperty(decl) || !COLOR_PROP.test(prop)) return;
    if (literalColors(decl.value, settings.allowedValues).length) {
      report(decl, `${code(declText(decl))} uses a literal color.`);
    }
  }),
);

// The `font` shorthand, part by part: `[style variant weight stretch] size[/line-height]
// family`. Returns { before, size, lineHeight, family } as value text (`before` is what
// stands before the size), or null when the value has no parts to read: a system font
// (`caption`, `menu`), a keyword such as `inherit`, or one `var()` for the whole shorthand.
const SYSTEM_FONTS = new Set(['caption', 'icon', 'menu', 'message-box', 'small-caption', 'status-bar']);
const FONT_SIZES = new Set(['xx-small', 'x-small', 'small', 'medium', 'large', 'x-large', 'xx-large', 'xxx-large', 'larger', 'smaller']);
function fontShorthand(value, allowed) {
  const nodes = parse(value).nodes;
  // Terms: the nodes between spaces, up to the first comma. The rest is more of the family.
  const comma = nodes.findIndex((n) => n.type === 'div' && n.value === ',');
  const head = nodes.slice(0, comma < 0 ? nodes.length : comma).filter((n) => n.type !== 'space' && n.type !== 'comment');
  const terms = head.filter((n) => n.type !== 'div');
  if (terms.length === 1 && comma < 0) {
    const only = terms[0];
    if (only.type === 'function' && only.value.toLowerCase() === 'var') return null;
    if (only.type === 'word' && (SYSTEM_FONTS.has(only.value.toLowerCase()) || allowed.has(only.value.toLowerCase()))) return null;
  }
  const isVar = (n) => n.type === 'function' && n.value.toLowerCase() === 'var';
  const isSize = (n) => {
    if (n.type === 'function') return !isVar(n);
    if (n.type !== 'word') return false;
    const unit = /^[+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?([a-z%]*)$/i.exec(n.value)?.[1];
    return (unit !== undefined && unit !== '') || FONT_SIZES.has(n.value.toLowerCase());
  };
  const slash = head.findIndex((n) => n.type === 'div' && n.value === '/');
  let size;
  let lineHeight;
  let familyFrom;
  if (slash > 0) {
    size = head[slash - 1];
    lineHeight = head[slash + 1];
    familyFrom = lineHeight ? terms.indexOf(lineHeight) + 1 : terms.length;
  } else {
    // No line height: the size is the first length, size keyword, or calculation. With
    // none (every part a token), the family is the last term and the size the one before.
    size = terms.find(isSize) ?? (terms.length > 1 ? terms[terms.length - 2] : undefined);
    familyFrom = size ? terms.indexOf(size) + 1 : terms.length - 1;
  }
  const sizeAt = size ? terms.indexOf(size) : familyFrom;
  const family = [...terms.slice(familyFrom), ...(comma < 0 ? [] : nodes.slice(comma))];
  return {
    before: terms.slice(0, Math.max(sizeAt, 0)).map((n) => stringify(n)),
    size: size ? stringify(size) : '',
    lineHeight: lineHeight ? stringify(lineHeight) : '',
    family,
  };
}

for (const [id, test] of [
  ['raw-spacing', (p) => SPACING_PROP.test(p)],
  ['raw-border-radius', (p) => RADIUS_PROP.test(p)],
  ['raw-font-size', (p) => p === 'font-size' || p === 'font'],
]) {
  defineRule(id, (root, { settings, report }) =>
    eachDecl(root, (decl, prop) => {
      if (isCustomProperty(decl) || !test(prop)) return;
      // In the `font` shorthand, the size is one part of the value.
      const value = prop === 'font' ? fontShorthand(decl.value, settings.allowedValues)?.size ?? '' : decl.value;
      if (rawLengths(value, settings.allowedValues).length) {
        report(decl, `${code(declText(decl))} uses a raw length.`);
      }
    }),
  );
}

// Generic families may follow a token as a last fallback: `var(--x-font), sans-serif`.
const GENERIC_FAMILIES = new Set([
  'serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-serif', 'ui-sans-serif',
  'ui-monospace', 'ui-rounded', 'math', 'emoji', 'fangsong',
]);
defineRule('non-token-font-family', (root, { settings, report }) =>
  eachDecl(root, (decl, prop) => {
    if (prop !== 'font-family' && prop !== 'font') return;
    // In the `font` shorthand, the family is what follows the size and line height.
    const all = prop === 'font' ? fontShorthand(decl.value, settings.allowedValues)?.family : parse(decl.value).nodes;
    if (!all) return;
    const nodes = all.filter((n) => n.type !== 'div' && n.type !== 'space');
    const isToken = (n) => n.type === 'function' && n.value.toLowerCase() === 'var' && n.nodes[0] && isNamespaceVar(settings, n.nodes[0].value);
    const isKeyword = (n) => n.type === 'word' && settings.allowedValues.has(n.value.toLowerCase());
    const isGeneric = (n) => n.type === 'word' && GENERIC_FAMILIES.has(n.value.toLowerCase());
    const viaToken = nodes.some(isToken);
    const ok = viaToken
      ? nodes.every((n) => isToken(n) || isGeneric(n) || isKeyword(n))
      : nodes.every(isKeyword);
    if (!ok) report(decl, `${code(declText(decl))} does not resolve through a token.`);
  }),
);

const WEIGHT_KEYWORDS = new Set(['normal', 'bold', 'bolder', 'lighter']);
const NORMAL = new Set(['normal']);
const SHORTHAND_WEIGHTS = new Set(['bold', 'bolder', 'lighter']);
defineRule('raw-typography', (root, { settings, report }) =>
  eachDecl(root, (decl, prop) => {
    const a = settings.allowedValues;
    let found = [];
    if (prop === 'font-weight') found = rawNumbersOrKeywords(decl.value, a, WEIGHT_KEYWORDS);
    else if (prop === 'line-height') found = rawNumbersOrKeywords(decl.value, a, NORMAL, { withUnits: true });
    else if (prop === 'letter-spacing') found = [...rawLengths(decl.value, a), ...rawNumbersOrKeywords(decl.value, a, NORMAL)];
    else if (prop === 'font') {
      // The shorthand: a weight before the size, and the line height after the `/`. Before
      // the size, `normal` may stand for the style, variant, or stretch, so it names no weight.
      const parts = fontShorthand(decl.value, a);
      if (!parts) return;
      found = [
        ...parts.before.flatMap((term) => rawNumbersOrKeywords(term, a, SHORTHAND_WEIGHTS)),
        ...rawNumbersOrKeywords(parts.lineHeight, a, NORMAL, { withUnits: true }),
      ];
    } else return;
    if (found.length) report(decl, `${code(declText(decl))} uses a literal value.`);
  }),
);

defineRule('non-token-variable', (root, { settings, info, report }) =>
  eachDecl(root, (decl) => {
    const names = new Set(varNames(decl.value));
    // With the engine, a variable declared in the global stylesheet is one finding, and it
    // is `stray-theme-variable`'s. What the declaration reads is still checked here.
    const stray = settings.engine === 'tailwind' && info.kind === 'global';
    if (isCustomProperty(decl) && !stray) names.add(decl.prop);
    for (const name of [...names].sort()) {
      if (isNamespaceVar(settings, name) || isAllowedVariable(settings, name)) continue;
      if (name !== decl.prop && bareThemeName(settings, name)) continue; // bare-theme-variable
      if (isTailwindPrimitive(settings, name)) {
        report(decl, `${code(name)} is a Tailwind primitive; use a semantic variable from ${path.basename(settings.tokensCss)}.`);
        continue;
      }
      if (settings.supplementalVariables.has(name)) continue;
      report(decl, `${code(name)} is a CSS variable outside the token namespace (${code(settings.prefix + '*')}).`);
    }
  }),
);

// With the engine: a read of one of shadcn's bare names (`var(--primary)`), which the theme
// doesn't define. Its fix is the theme's name for it.
defineRule('bare-theme-variable', (root, { settings, report }) =>
  eachDecl(root, (decl) => {
    for (const name of [...new Set(varNames(decl.value))].sort()) {
      const token = bareThemeName(settings, name);
      if (!token || isAllowedVariable(settings, name)) continue;
      report(decl, bareThemeDetail(settings, name, token));
    }
  }),
);

defineRule(
  'local-token-override',
  (root, { settings, report }) =>
    eachDecl(root, (decl) => {
      if (!isCustomProperty(decl) || !tokenOf(settings, decl.prop)) return;
      if (varNames(decl.value).length) return;
      report(decl, `${code(decl.prop)} redefines a namespace token with a literal value: ${code(normalize(decl.value))}.`);
    }),
  { kinds: ['component', 'stylesheet', 'inline'] },
);

// With the engine, the theme is the design system's theme file, which the token build
// writes. A theme variable in the global CSS is outside it: `shadcn add` writes its
// components' variables into the file components.json names. Runs on the global
// stylesheet only, so the theme file itself, where the bridge's names live, is never read.
// Read once per version of the theme file, so an editor's Stylelint sees a rebuilt theme.
const themeNames = new Map();
function namesInTheme(settings) {
  const file = path.resolve(settings.root, settings.tokensCss);
  let stamp = 'missing';
  try {
    const stat = fs.statSync(file);
    stamp = `${stat.mtimeMs}:${stat.size}`;
  } catch {
    // No theme yet: every variable is outside it.
  }
  if (themeNames.get(file)?.stamp !== stamp) {
    let text = '';
    try {
      text = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    } catch {
      // As above.
    }
    themeNames.set(file, { stamp, names: new Set([...text.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1])) });
  }
  return themeNames.get(file).names;
}

defineRule(
  'stray-theme-variable',
  (root, { settings, report }) => {
    if (settings.engine !== 'tailwind') return;
    const theme = namesInTheme(settings);
    const file = path.basename(settings.tokensCss);
    root.walkDecls((decl) => {
      if (!isCustomProperty(decl) || isAllowedVariable(settings, decl.prop)) return;
      if (theme.has(decl.prop)) report(decl, `${code(decl.prop)} in the global CSS overrides the design system's ${file}.`);
      else report(decl, `${code(decl.prop)} is a theme variable in the global CSS, outside the design system's ${file}.`);
    });
  },
  { kinds: ['global'] },
);

// ---- Token usage ------------------------------------------------------------------------

function tokensIn(settings, decl) {
  if (isCustomProperty(decl)) return [];
  return [...new Set(varNames(decl.value).map((n) => tokenOf(settings, n)).filter(Boolean))];
}

function selectorChain(node) {
  const parts = [];
  for (let p = node.parent; p; p = p.parent) if (p.type === 'rule') parts.unshift(p.selector);
  return parts.join(' ');
}

defineRule('token-wrong-property', (root, { settings, report }) =>
  eachDecl(root, (decl, prop) => {
    for (const token of tokensIn(settings, decl)) {
      const scopes = restrictingScopes(settings, token).filter((s) => settings.usage.scopes[s]);
      if (scopes.length && !scopes.some((s) => settings.usage.scopes[s](prop))) {
        report(decl, `${code(token)} in ${code(prop)} is outside its Figma scopes (${scopes.map(code).join(', ')}).`);
      }
      const g = groupFor(settings, token)?.group;
      if (g?.properties && !g.properties(prop)) {
        report(decl, `${code(token)} in ${code(prop)} is outside group ${code(g.id)}.`);
      }
    }
  }),
);

// Two sources say a token is not for direct use: its usage-map group (`direct: false`),
// and Figma, where the designer hid the variable from publishing. A hidden variable is a
// building block that published variables point at, so code reaches it through one of
// those, as a designer has to.
defineRule('token-not-for-direct-use', (root, { settings, report }) =>
  eachDecl(root, (decl, prop) => {
    for (const token of tokensIn(settings, decl)) {
      const g = groupFor(settings, token)?.group;
      const why = [
        ...(settings.manifest?.[token]?.hidden ? ['hidden from publishing in Figma'] : []),
        ...(g && !g.direct ? [`group ${code(g.id)}`] : []),
      ];
      if (why.length) report(decl, `${code(token)} in ${code(prop)} is not for direct use (${why.join('; ')}).`);
    }
  }),
);

// An inline style has no selector, so there a token whose group sets `selectors` is always
// outside them.
defineRule('token-wrong-context', (root, { settings, info, report }) =>
  eachDecl(root, (decl, prop) => {
    const chain = info.kind === 'inline' ? '' : selectorChain(decl);
    for (const token of tokensIn(settings, decl)) {
      const g = groupFor(settings, token)?.group;
      if (g?.selectors && !g.selectors.some((s) => chain.includes(s))) {
        report(decl, `${code(token)} in ${code(prop)} is outside the selectors of group ${code(g.id)}.`);
      }
    }
  }),
);

defineRule('token-unclassified', (root, { settings, report }) =>
  eachDecl(root, (decl) => {
    for (const token of tokensIn(settings, decl)) {
      if (!restrictingScopes(settings, token).length && !groupFor(settings, token)) {
        report(decl, `${code(token)} has no restricting Figma scope and no usage-map group.`);
      }
    }
  }),
);

defineRule('token-unpaired', (root, { settings, report }) => {
  const blocks = [root, ...collectRules(root)];
  for (const block of blocks) {
    const decls = (block.nodes ?? []).filter((n) => n.type === 'decl');
    const uses = decls.map((d) => ({ decl: d, prop: d.prop.toLowerCase(), tokens: tokensIn(settings, d) }));
    for (const use of uses) {
      for (const token of use.tokens) {
        const found = groupFor(settings, token);
        if (!found?.group.pairs.length) continue;
        for (const pair of found.group.pairs) {
          for (const other of uses) {
            if (other === use || !pair.properties(other.prop)) continue;
            for (const partner of other.tokens) {
              const short = partner.slice(settings.prefix.length);
              if (pair.tokens.some((p) => tokenPattern(p, found.captures)(short))) continue;
              report(
                use.decl,
                `${code(token)} in ${code(use.prop)} is paired with ${code(partner)} in ${code(other.prop)}, outside the pairs of group ${code(found.group.id)}.`,
              );
            }
          }
        }
      }
    }
  }
});

// A compound style (design-system/tokens/styles.json) used in part: a block sets one of a
// style's properties from the style's own token, and not all of the others.
// It reports what a block leaves out, so an inline style with entries that could not be
// read is skipped: what looks missing may be among them.
defineRule('style-partial', (root, { settings, info, report }) => {
  if (!settings.styles.length) return;
  for (const block of [root, ...collectRules(root)]) {
    if (info.kind === 'inline' && block.selector === INLINE_OPEN_SELECTOR) continue;
    const uses = (block.nodes ?? [])
      .filter((n) => n.type === 'decl')
      .map((d) => ({ decl: d, prop: d.prop.toLowerCase(), tokens: tokensIn(settings, d) }));
    const sets = (prop, token) => uses.some((u) => u.prop === prop && u.tokens.includes(token));
    for (const style of settings.styles) {
      const hit = uses.find((u) => style.triggers.has(u.prop) && u.tokens.includes(style.properties[u.prop]));
      if (!hit) continue;
      const missing = Object.entries(style.properties).filter(([prop, token]) => !sets(prop, token)).map(([prop]) => prop);
      if (!missing.length) continue;
      report(
        hit.decl,
        `${code(style.properties[hit.prop])} in ${code(hit.prop)} belongs to style ${code(style.name)}, which also sets ${missing.map(code).join(', ')}. Use the class ${code(`.${style.className}`)}.`,
      );
    }
  }
});

function collectRules(root) {
  const rules = [];
  root.walkRules((r) => rules.push(r));
  return rules;
}

// ---- Scoping errors ---------------------------------------------------------------------

// Split a parsed selector into compounds, tracking CSS-module style `:global` / `:local`
// switches. A compound is local when, in local mode, it has anything other than a
// `:global(...)` pseudo or a nesting `&`. That holds where the framework scopes every
// selector of a block (Svelte, Vue's `scoped`, Astro). A CSS module (`cssModule`) only
// rewrites classes and ids, so there a compound is local when it has one of the module's
// own: see `ownsCompound`.
function hasLocalCompound(selector, cssModule) {
  let mode = 'local';
  let compound = [];
  let local = false;
  const flush = () => {
    if (mode === 'local') {
      if (cssModule ? ownsCompound(compound) : compound.some((n) => !isGlobalPseudo(n) && n.type !== 'nesting')) local = true;
    }
    compound = [];
  };
  for (const node of selector.nodes) {
    if (node.type === 'combinator') {
      flush();
      continue;
    }
    if (node.type === 'pseudo' && /^:(global|local)$/i.test(node.value) && !node.nodes.length) {
      flush();
      mode = node.value.toLowerCase() === ':global' ? 'global' : 'local';
      continue;
    }
    compound.push(node);
  }
  flush();
  return local;
}
const isGlobalPseudo = (n) => n.type === 'pseudo' && n.value.toLowerCase() === ':global';

// In a CSS module: whether a compound targets the component, the way the contract tells a
// component style from a global one ("Scoping: global or component"): by a class or an id,
// also inside `:is()`, `:where()`, `:has()`, or `:local()`, or by a `data-` attribute that is
// not a theme switch on `html` or `:root`. `h1`, `*`, `:root`, and `a:not(.x)` reach every
// page that loads the module.
function ownsCompound(nodes) {
  return nodes.some((n) => {
    if (n.type === 'class' || n.type === 'id') return true;
    if (n.type === 'attribute') return /^data-/i.test(n.attribute) && !onRootElement(n);
    if (n.type !== 'pseudo' || !n.nodes?.length || /^:(global|not)$/i.test(n.value)) return false;
    return n.nodes.some((sel) => sel.nodes?.length && ownsCompound(sel.nodes));
  });
}

// ICSS, the part of CSS modules that passes values to and from JavaScript: `:export { … }`
// and `:import("…") { … }` hold names, not styles.
const isIcss = (rule) => /^:(export|import\b)/i.test(rule.selector.trim());

// The rule's selector, parsed, or undefined when it cannot be parsed. That is reported as
// Stylelint reports it for its own rules, as a parse error on the file and once per rule
// block: the validator stops on it (exit 2), and an editor shows it instead of a crash.
const unparsed = new WeakMap();
function parseSelector(rule, result) {
  try {
    return selectorParser().astSync(rule.selector);
  } catch (err) {
    if (!unparsed.has(result)) unparsed.set(result, new WeakSet());
    if (!unparsed.get(result).has(rule)) {
      unparsed.get(result).add(rule);
      const why = String(err?.message ?? err).split('\n')[0];
      result.warn(`Cannot parse the selector ${code(normalize(rule.selector))} (${why})`, { node: rule, stylelintType: 'parseError' });
    }
    return undefined;
  }
}

// A selector that cannot be parsed counts as local: the parse error is its report.
function ruleIsLocal(rule, result, cssModule) {
  const sel = parseSelector(rule, result);
  if (!sel) return true;
  return sel.nodes.length > 0 && sel.nodes.every((s) => hasLocalCompound(s, cssModule));
}

// How a component file's style block is scoped: { tag, scoped, where, cssModule }. `tag` is
// the block's opening tag, `where` the element that makes a block global whatever its tag
// says, and `cssModule` is true for a block whose classes alone are scoped (Vue's
// `<style module>`).
const STYLE_TAG = /<style\b([^>]*)>\s*$/i;
function blockScope(root, framework) {
  const m = STYLE_TAG.exec(root.raws?.codeBefore ?? '');
  if (!m) return { tag: null, scoped: true };
  const attrs = m[1];
  const tag = normalize(`<style${attrs}>`.replace(/\s+lang=("[^"]*"|'[^']*'|\S+)/i, ''));
  const has = (re) => re.test(attrs);
  let scoped = true;
  let where;
  let cssModule = false;
  if (framework === 'vue') {
    scoped = has(/\s(scoped|module)(\s|=|$)/i);
    cssModule = scoped && !has(/\sscoped(\s|=|$)/i);
  } else if (framework === 'astro') {
    // `is:inline` leaves the block as written, so nothing scopes it.
    scoped = !has(/\sis:(global|inline)(\s|=|$)/i);
  } else if (framework === 'svelte') {
    scoped = !has(/\sglobal(\s|=|$)/i);
    // Svelte leaves a <style> inside <svelte:head> as it is: it styles the whole page.
    if (scoped && inSvelteHead(root)) {
      scoped = false;
      where = '<svelte:head>';
    }
  }
  return { tag, scoped, where, cssModule };
}

// The root's own source is the block alone; postcss-html keeps the whole file beside it.
function inSvelteHead(root) {
  const file = root.source?.input?.document ?? root.document?.source?.input?.css;
  if (typeof file !== 'string') return false;
  const before = file.slice(0, root.source?.start?.offset ?? 0).replace(/<!--[\s\S]*?-->/g, '');
  return before.lastIndexOf('<svelte:head') > before.lastIndexOf('</svelte:head');
}

defineRule(
  'unscoped-style',
  (root, { info, report, result }) => {
    if (info.kind === 'component') {
      const { tag, scoped, where, cssModule } = blockScope(root, info.framework);
      if (!scoped) {
        const first = root.first ?? root;
        return report(first, `${code(tag)}${where ? ` in ${code(where)}` : ''} is not scoped.`);
      }
      const module = cssModule || info.framework === 'css-module';
      const reported = new Set();
      root.walkRules((rule) => {
        if (inKeyframes(rule) || (module && isIcss(rule))) return;
        for (let p = rule.parent; p; p = p.parent) if (reported.has(p)) return;
        let ancestorLocal = false;
        for (let p = rule.parent; p; p = p.parent) if (p.type === 'rule' && ruleIsLocal(p, result, module)) ancestorLocal = true;
        if (ancestorLocal || ruleIsLocal(rule, result, module)) return;
        reported.add(rule);
        report(rule, `${code(normalize(rule.selector))} is not nested under one of the component's own selectors.`);
      });
      return;
    }
    // A stylesheet that is neither the global stylesheet, a token file, nor a CSS module:
    // its rules must sit inside @scope.
    const reported = new Set();
    root.walkRules((rule) => {
      if (inKeyframes(rule)) return;
      for (let p = rule.parent; p; p = p.parent) {
        if (reported.has(p)) return;
        if (p.type === 'atrule' && p.name.toLowerCase() === 'scope') return;
      }
      reported.add(rule);
      report(rule, `${code(normalize(rule.selector))} is outside \`@scope\` in a stylesheet that is not the global stylesheet.`);
    });
  },
  { kinds: ['component', 'stylesheet'] },
);

defineRule(
  'global-component-leak',
  (root, { settings, report, result }) =>
    root.walkRules((rule) => {
      if (inKeyframes(rule)) return;
      const offending = new Set();
      parseSelector(rule, result)?.walk((node) => {
        if (node.type === 'class' && !settings.allowedGlobalClasses.has(node.value)) offending.add(`.${node.value}`);
        else if (node.type === 'id') offending.add(`#${node.value}`);
        else if (node.type === 'attribute' && /^data-/i.test(node.attribute) && !onRootElement(node)) {
          offending.add(`[${node.attribute}]`);
        }
      });
      if (offending.size) {
        report(
          rule,
          `${code(normalize(rule.selector))} styles a component in the global stylesheet (${[...offending].map(code).join(', ')}).`,
        );
      }
    }),
  { kinds: ['global'] },
);

// True when the attribute sits in a compound on `html` or `:root`, like a theme switch.
function onRootElement(attr) {
  const siblings = attr.parent.nodes;
  let start = siblings.indexOf(attr);
  let end = start;
  while (start > 0 && siblings[start - 1].type !== 'combinator') start--;
  while (end < siblings.length - 1 && siblings[end + 1].type !== 'combinator') end++;
  return siblings
    .slice(start, end + 1)
    .some((n) => (n.type === 'tag' && n.value.toLowerCase() === 'html') || (n.type === 'pseudo' && n.value.toLowerCase() === ':root'));
}

export default plugins;
