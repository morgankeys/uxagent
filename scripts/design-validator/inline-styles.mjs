// Inline styles in JSX (contract: "Inline styles in JSX" in design-in-code.md in
// agents/reference/). Stylelint reads stylesheets and style blocks, and in JSX an inline
// style is a JavaScript object, so this file does three things:
// 1. finds every `style={{ … }}` in a `.jsx` or `.tsx` file (`findStyleObjects`);
// 2. writes the entries whose key and value are literals as CSS declarations, one rule per
//    style object (`cssProperty`, `cssValue`, `toCss`);
// 3. runs the validator's deviation rules on that CSS and gives each finding the line of
//    its entry in the JSX file (`checkInlineStyles`).
// Entries it cannot read (a spread, a computed key, a value that is an expression) are
// counted and never evaluated. No parser: the scanner walks the source text and knows
// strings, template literals, comments, regular expressions, brackets, and JSX tags and
// text. The contract lists what it does not read.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import stylelint from 'stylelint';
import { JSX_EXTENSIONS, listSourceFiles } from './components.mjs';
import { INLINE_OPEN_SELECTOR, INLINE_SELECTOR } from './settings.mjs';
import { inlineStyleConfig } from './stylelint-config.mjs';

const CLOSER = { '(': ')', '[': ']', '{': '}' };
const IDENT_START = /[A-Za-z_$]|[^\x00-\x7f]/;
const IDENT_PART = /[\w$]|[^\x00-\x7f]/;
const NAME_PART = /[\w$.:-]|[^\x00-\x7f]/; // a tag or attribute name: `Dialog.Root`, `aria-label`, `xlink:href`

// Keywords an expression can follow, so `return <p>` opens an element and `return /x/` a
// regular expression.
const BEFORE_OPERAND = new Set([
  'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else',
  'yield', 'await', 'default',
]);

const NUMBER = /0[xX][\da-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?/y;
const SETS_NOTHING = /(?:undefined|null|true|false)(?![\w$])/y;
const TYPE_ASSERTION = /(?:as|satisfies)(?![\w$])/y;
const TYPE_PARAMETER = /extends(?![\w$])/y;

const ESCAPES = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };

// The text a string or template literal stands for, given what is between its quotes.
export function unquote(body) {
  return body.replace(/\\(?:u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|\r?\n|([^]))/g, (_, braced, four, two, char) => {
    const hex = braced ?? four ?? two;
    if (hex !== undefined) {
      const point = parseInt(hex, 16);
      return point <= 0x10ffff ? String.fromCodePoint(point) : '';
    }
    if (char === undefined) return ''; // a line continuation
    return ESCAPES[char] ?? char;
  });
}

// Every style object in a JSX file: the value of an attribute named `style`, when that value
// is an object literal written in place. Each is
//   { line, entries: [{ line, key, value }], unchecked }
// `entries` are the properties whose key is a name or a quoted string and whose value is a
// string or a number written out; `value` is that string or number. `unchecked` counts the
// rest: spreads, computed keys, shorthand properties, and values that are expressions.
// A value of `undefined`, `null`, `true`, or `false` sets no style and is in neither.
export function findStyleObjects(text) {
  const n = text.length;
  const objects = [];
  let i = 0;
  // True where an operand may start, so `/` opens a regular expression and `<` an element.
  // False after a value, where they are division and less-than.
  let operand = true;
  // Where a `<` was tried as an element and was not one. Whether it is one depends only on
  // the text after it, so it is tried once: without this, text that looks like elements
  // inside one another (a run of generic function types) is read again for each of them.
  const notElements = new Set();

  const lineStarts = [0];
  for (let k = 0; k < n; k++) if (text.charCodeAt(k) === 10) lineStarts.push(k + 1);
  const lineAt = (index) => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= index) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
  const matchAt = (re) => {
    re.lastIndex = i;
    return re.exec(text);
  };

  // Skips whitespace and comments.
  function space() {
    while (i < n) {
      const c = text[i];
      if (c === '/' && text[i + 1] === '/') {
        while (i < n && text[i] !== '\n') i++;
      } else if (c === '/' && text[i + 1] === '*') {
        const end = text.indexOf('*/', i + 2);
        i = end < 0 ? n : end + 2;
      } else if (/\s/.test(c)) i++;
      else return;
    }
  }

  // On a quote: skips the string. A string that does not close ends with its line.
  function string() {
    const quote = text[i++];
    while (i < n && text[i] !== quote && text[i] !== '\n') i += text[i] === '\\' ? 2 : 1;
    if (text[i] === quote) i++;
  }

  // On a backtick: skips the template literal. True when it has a `${ }`.
  function template() {
    let interpolated = false;
    i++;
    while (i < n) {
      const c = text[i];
      if (c === '\\') i += 2;
      else if (c === '`') {
        i++;
        break;
      } else if (c === '$' && text[i + 1] === '{') {
        interpolated = true;
        i += 2;
        operand = true;
        if (code('}')) i++;
      } else i++;
    }
    return interpolated;
  }

  // On a `/` where an operand may start: skips the regular expression. False, and nothing
  // skipped, when the line holds no end for one.
  function regex() {
    let inClass = false;
    for (let j = i + 1; j < n; j++) {
      const c = text[j];
      if (c === '\n') return false;
      if (c === '\\') j++;
      else if (c === '[') inClass = true;
      else if (c === ']') inClass = false;
      else if (c === '/' && !inClass) {
        j++;
        while (j < n && IDENT_PART.test(text[j])) j++;
        i = j;
        return true;
      }
    }
    return false;
  }

  // Walks JavaScript until the bracket that closes the one already open (`close`); with
  // `comma`, also until a comma at this level. True when it stopped there, with `i` on that
  // character. False at the end of the text, or on a closing bracket of another kind, which
  // is left for the level it belongs to.
  function code(close, comma = false) {
    while (i < n) {
      const c = text[i];
      if (c === close || (comma && c === ',')) return true;
      if (c === ')' || c === ']' || c === '}') {
        if (close) return false;
        i++;
        operand = false;
      } else if (c === '"' || c === "'") {
        string();
        operand = false;
      } else if (c === '`') {
        template();
        operand = false;
      } else if (c === '/' && (text[i + 1] === '/' || text[i + 1] === '*')) {
        space();
      } else if (c === '/') {
        if (operand && regex()) operand = false;
        else {
          i++;
          operand = true;
        }
      } else if (c === '(' || c === '[' || c === '{') {
        i++;
        operand = true;
        if (code(CLOSER[c])) i++;
        operand = false;
      } else if (c === '<' && operand && (text[i + 1] === '>' || IDENT_START.test(text[i + 1] ?? ''))) {
        // An element, or something else that starts the same way (type parameters). When
        // it does not read as an element, go back and read it as code.
        const at = i;
        const found = objects.length;
        if (element()) operand = false;
        else {
          objects.length = found;
          i = at + 1;
          operand = true;
        }
      } else if (IDENT_START.test(c)) {
        const start = i;
        while (i < n && IDENT_PART.test(text[i])) i++;
        operand = BEFORE_OPERAND.has(text.slice(start, i));
      } else if (/\d/.test(c)) {
        while (i < n && /[\w.]/.test(text[i])) i++;
        operand = false;
      } else if (/\s/.test(c)) {
        i++;
      } else {
        i++;
        operand = true;
      }
    }
    return false;
  }

  // On the `<` after a tag name, as in `<Select<Option> …>`: skips the type arguments.
  function typeArguments() {
    let depth = 0;
    while (i < n) {
      const c = text[i];
      if (c === '"' || c === "'") {
        string();
        continue;
      }
      if (c === '<') depth++;
      else if (c === '>' && text[i - 1] !== '=' && --depth === 0) {
        i++;
        return true;
      }
      i++;
    }
    return false;
  }

  // On the `{` of an attribute value or a child: skips the expression and its `}`. With
  // `style`, an object literal at its start is read as a style object.
  function container(style = false) {
    i++;
    operand = true;
    if (style) {
      space();
      if (text[i] === '{') {
        const object = styleObject();
        if (!object) return false;
        objects.push(object);
        operand = false;
      }
    }
    if (!code('}')) return false;
    i++;
    return true;
  }

  // After type parameters, on the `(` of what may be a parameter list: true when it is one,
  // so that `<T>(x: T) => void` and `<T>(x: T): T => x` are a function type and an arrow
  // function, and `<p>(optional)</p>` is still an element.
  function parameterList() {
    let depth = 0;
    for (let j = i; j < n; j++) {
      const c = text[j];
      if (c === '(') depth++;
      else if (c === ')' && --depth === 0) return /^\s*(?:=>|:[^;<{]*=>)/.test(text.slice(j + 1, j + 200));
      else if (c === '<' && text[j + 1] === '/') return false;
    }
    return false;
  }

  // On a `<`: reads one element, with its attributes and children, and stops after it.
  // False when the text is not an element after all; the caller goes back.
  function element() {
    const at = i;
    if (notElements.has(at)) return false;
    if (readElement()) return true;
    notElements.add(at);
    return false;
  }

  function readElement() {
    i++;
    const nameStart = i;
    while (i < n && NAME_PART.test(text[i])) i++;
    const name = text.slice(nameStart, i);
    space();
    // `<T,>(x) => …` and `<T extends U>(x) => …` are type parameters, and so is `<T>` right
    // before a parameter list.
    if (name && (text[i] === ',' || text[i] === '=' || matchAt(TYPE_PARAMETER))) return false;
    if (name && text[i] === '>' && text[i + 1] === '(') {
      i++;
      const typeParameters = parameterList();
      i--;
      if (typeParameters) return false;
    }
    if (name && text[i] === '<' && !typeArguments()) return false;

    for (;;) {
      space();
      if (i >= n) return false;
      const c = text[i];
      if (c === '/' && text[i + 1] === '>') {
        i += 2;
        return true;
      }
      if (c === '>') {
        i++;
        break;
      }
      if (c === '{') {
        if (!container()) return false; // {...spread}
        continue;
      }
      const attrStart = i;
      while (i < n && NAME_PART.test(text[i])) i++;
      if (i === attrStart) return false;
      const attr = text.slice(attrStart, i);
      space();
      if (text[i] !== '=') continue;
      i++;
      space();
      const v = text[i];
      if (v === '"' || v === "'") {
        const end = text.indexOf(v, i + 1);
        if (end < 0) return false;
        i = end + 1;
      } else if (v === '{') {
        if (!container(attr === 'style')) return false;
      } else if (v === '<') {
        if (!element()) return false;
      } else return false;
    }

    // Children: text is skipped as it is, so a quote or `//` in it starts nothing.
    for (;;) {
      while (i < n && text[i] !== '<' && text[i] !== '{') i++;
      if (i >= n) return false;
      if (text[i] === '{') {
        if (!container()) return false;
      } else if (text[i + 1] === '/') {
        i += 2;
        space();
        const closeStart = i;
        while (i < n && NAME_PART.test(text[i])) i++;
        const closeName = text.slice(closeStart, i);
        space();
        if (text[i] !== '>' || closeName !== name) return false;
        i++;
        return true;
      } else if (!element()) return false;
    }
  }

  // On the `{` of an object literal: reads its entries and stops after its `}`. Undefined
  // when the text ends first.
  function styleObject() {
    const object = { line: lineAt(i), entries: [], unchecked: 0 };
    i++;
    for (;;) {
      space();
      if (i >= n) return undefined;
      if (text[i] === '}') {
        i++;
        return object;
      }
      if (text[i] === ',') {
        i++;
        continue;
      }
      const start = i;
      const entry = property();
      if (i === start) return undefined; // a bracket that closes nothing here
      if (entry === null) object.unchecked++;
      else if (entry) object.entries.push({ line: lineAt(start), ...entry });
    }
  }

  // Reads one entry of a style object and stops on the `,` or `}` after it. Returns
  // { key, value } for a literal, undefined for a value that sets nothing, and null for
  // an entry that is not read.
  function property() {
    let key;
    const c = text[i];
    if (c === '"' || c === "'") {
      const start = i;
      string();
      if (text[i - 1] === c && i - start >= 2) key = unquote(text.slice(start + 1, i - 1));
    } else if (IDENT_START.test(c)) {
      const start = i;
      while (i < n && IDENT_PART.test(text[i])) i++;
      key = text.slice(start, i);
    }
    operand = true;
    if (key !== undefined) {
      space();
      if (text[i] === ':') {
        i++;
        space();
        const valueStart = i;
        const value = literal();
        operand = i === valueStart;
        if (value !== null) {
          space();
          // A type assertion (`'absolute' as const`) does not change the value.
          if (matchAt(TYPE_ASSERTION)) code('}', true);
          if (i >= n || text[i] === ',' || text[i] === '}') return value === undefined ? undefined : { key, value };
        }
      }
    }
    code('}', true);
    return null;
  }

  // The literal at `i`: a string, a number, or undefined for one that sets no style. Null
  // for anything else.
  function literal() {
    const c = text[i];
    if (c === '"' || c === "'") {
      const start = i;
      string();
      return text[i - 1] === c && i - start >= 2 ? unquote(text.slice(start + 1, i - 1)) : null;
    }
    if (c === '`') {
      const start = i;
      if (template() || text[i - 1] !== '`') return null;
      return unquote(text.slice(start + 1, i - 1));
    }
    if (matchAt(SETS_NOTHING)) {
      i = SETS_NOTHING.lastIndex;
      return undefined;
    }
    const start = i;
    let sign = 1;
    if (c === '-' || c === '+') {
      sign = c === '-' ? -1 : 1;
      i++;
      while (text[i] === ' ') i++;
    }
    const number = matchAt(NUMBER);
    const after = number ? text[NUMBER.lastIndex] ?? '' : '';
    if (!number || after === '.' || IDENT_PART.test(after)) {
      i = start;
      return null;
    }
    i = NUMBER.lastIndex;
    const value = sign * Number(number[0].replaceAll('_', ''));
    return Number.isFinite(value) ? value : null;
  }

  code(null);
  return objects;
}

// The properties React writes a number for as it is, with no `px` added: its own list
// (`isUnitlessNumber` in React DOM). React also treats each one's vendor-prefixed form
// (`WebkitLineClamp`, `msFlexGrow`) as unitless.
export const REACT_UNITLESS = [
  'animationIterationCount', 'aspectRatio', 'borderImageOutset', 'borderImageSlice', 'borderImageWidth',
  'boxFlex', 'boxFlexGroup', 'boxOrdinalGroup', 'columnCount', 'columns', 'flex', 'flexGrow', 'flexPositive',
  'flexShrink', 'flexNegative', 'flexOrder', 'gridArea', 'gridRow', 'gridRowEnd', 'gridRowSpan',
  'gridRowStart', 'gridColumn', 'gridColumnEnd', 'gridColumnSpan', 'gridColumnStart', 'fontWeight',
  'lineClamp', 'lineHeight', 'opacity', 'order', 'orphans', 'scale', 'tabSize', 'widows', 'zIndex', 'zoom',
  // SVG
  'fillOpacity', 'floodOpacity', 'stopOpacity', 'strokeDasharray', 'strokeDashoffset', 'strokeMiterlimit',
  'strokeOpacity', 'strokeWidth',
];

const PROPERTY = /^(?:--[\w-]+|-?[a-z][a-z0-9]*(?:-[a-z0-9]+)*)$/;

// The CSS property a style object's key names, the way React writes it: `backgroundColor`
// is `background-color`, `WebkitLineClamp` is `-webkit-line-clamp`, `msTransform` is
// `-ms-transform`, and a custom property (`--x`) stays as written. Null when the key is not
// a property name.
export function cssProperty(key) {
  if (key.startsWith('--')) return PROPERTY.test(key) ? key : null;
  if (key === 'cssFloat') return 'float';
  const prop = key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`).replace(/^ms-/, '-ms-');
  return PROPERTY.test(prop) ? prop : null;
}

const UNITLESS = new Set(REACT_UNITLESS.map(cssProperty));
const isUnitless = (prop) => UNITLESS.has(prop.replace(/^-(?:webkit|moz|ms|o)-/, ''));

// True when the text can be the value of a declaration as it is: its quotes and brackets
// close, and nothing in it ends the declaration or its rule early.
function fitsInDeclaration(text) {
  const open = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'") {
      i++;
      while (i < text.length && text[i] !== c) i += text[i] === '\\' ? 2 : 1;
      if (i >= text.length) return false;
    } else if (c === '(' || c === '[') open.push(CLOSER[c]);
    else if (c === ')' || c === ']') {
      if (open.pop() !== c) return false;
    } else if (c === '{' || c === '}' || c === '\\' || (c === ';' && !open.length) || (c === '/' && text[i + 1] === '*')) {
      return false;
    }
  }
  return !open.length;
}

// The CSS value for a style object's value, the way React writes it. A string is used as
// it is. A number gets `px`, unless it is 0, the property is unitless, or the property is
// a custom property. Returns '' for a value that sets nothing (an empty string), and null
// for a string that cannot be written as one declaration.
export function cssValue(prop, value) {
  if (typeof value === 'number') {
    return value === 0 || prop.startsWith('--') || isUnitless(prop) ? String(value) : `${value}px`;
  }
  const text = value.replace(/\s+/g, ' ').trim();
  return fitsInDeclaration(text) ? text : null;
}

// The style objects of one file as CSS: one rule per object, one declaration per line.
// `lines[k]` is the line in the JSX file that line k + 1 of the CSS came from. `unchecked`
// counts the entries that are not in the CSS and should have been: those the scanner could
// not read, and those that cannot be written as a declaration.
export function toCss(objects) {
  const css = [];
  const lines = [];
  let unchecked = 0;
  let declarations = 0;
  const push = (text, line) => {
    css.push(text);
    lines.push(line);
  };
  for (const object of objects) {
    const decls = [];
    let open = object.unchecked;
    for (const entry of object.entries) {
      const prop = cssProperty(entry.key);
      const value = prop === null ? null : cssValue(prop, entry.value);
      if (value === null) open++;
      else if (value !== '') decls.push([`  ${prop}: ${value};`, entry.line]);
    }
    unchecked += open;
    if (!decls.length) continue;
    push(`${open ? INLINE_OPEN_SELECTOR : INLINE_SELECTOR} {`, object.line);
    for (const [text, line] of decls) push(text, line);
    push('}', object.line);
    declarations += decls.length;
  }
  return { css: css.length ? `${css.join('\n')}\n` : '', lines, unchecked, declarations };
}

const posix = (p) => p.split(path.sep).join('/');

// The CSS is linted under the JSX file's name, so that exemptions match it. A project's
// `.stylelintignore` is about the files Stylelint reads, and must not drop that CSS, so
// Stylelint is given an ignore file that does not exist. `validate.ignore` is what leaves
// a JSX file out.
const NO_IGNORE_FILE = fileURLToPath(new URL('./no-stylelintignore', import.meta.url));

// Checks the inline styles of every `.jsx` and `.tsx` file in the apps' folders (the same
// folders, and the same `validate.ignore`, as the component checks). Returns
//   warnings:   [{ file, line, rule, text }], Stylelint's findings with the JSX file's path
//               (relative to the project root) and the line of the entry;
//   unchecked:  [{ file, count }], the entries that were not checked, by file;
//   unreadable: the files nested too deeply for the scanner to walk.
export async function checkInlineStyles(settings) {
  const config = inlineStyleConfig({ root: settings.root });
  const warnings = [];
  const unchecked = [];
  const unreadable = [];
  for (const file of listSourceFiles(settings, JSX_EXTENSIONS)) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    if (!/\bstyle\b/.test(text)) continue;
    const rel = posix(path.relative(settings.root, file));
    let objects;
    try {
      objects = findStyleObjects(text);
    } catch (err) {
      // The scanner calls itself once per open bracket; thousands deep, it runs out of stack.
      if (!(err instanceof RangeError)) throw err;
      unreadable.push(rel);
      continue;
    }
    const { css, lines, unchecked: skipped, declarations } = toCss(objects);
    let count = skipped;
    if (css) {
      const { results } = await stylelint.lint({ code: css, codeFilename: file, config, cwd: settings.root, ignorePath: NO_IGNORE_FILE });
      const found = results[0]?.warnings ?? [];
      // The CSS is built here, so one that does not parse is no fault of the project's:
      // its declarations count as not checked.
      if (found.some((w) => w.rule === 'CssSyntaxError')) count += declarations;
      else for (const w of found) warnings.push({ file: rel, line: lines[w.line - 1] ?? 1, rule: w.rule, text: w.text });
    }
    if (count) unchecked.push({ file: rel, count });
  }
  return { warnings, unchecked, unreadable };
}
