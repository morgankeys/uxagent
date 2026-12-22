// How a token's exported value becomes a CSS value, where the export alone does not say:
// which unit a `number` gets, and which `string` values a browser needs as numbers. This
// file is the only place those decisions are made: change a row here to change it for
// the whole build.

// Names that say "weight", and names that say the weight is a stroke's or a border's.
const WEIGHT = /(^|-)(font-)?weight(-|$)/;
const STROKE = /(^|-)(stroke|border)(-|$)/;

// ---- numbers --------------------------------------------------------------------------
//
// Figma exports every dimension as a unitless number, so this table decides. Rules are
// tried in order and the first match wins. A rule matches when every condition it sets
// holds:
//   scopes  the token's Figma scopes include one of these (`com.figma.scopes`)
//   name    the token's Figma path, kebab-cased and joined with `-`, matches this pattern
//           (`Body/Large/Line Height (percent)` → `body-large-line-height-percent`).
//           It is the path in Figma, not the CSS name, so prefixes and web names in the
//           settings do not change which rule applies.
//   not     the same name does not match this pattern
//   test    a function of the number, for rules that depend on the value
// `unit` is what is appended: 'px', '%', 'rem', or '' for unitless. `factor`, when set,
// multiplies the number first (0.01 turns 145 into 1.45; 1/16 turns px into rem).
export const UNIT_RULES = [
  { scopes: ['FONT_WEIGHT'], unit: '', why: 'font weights are unitless' },
  // Figma calls a stroke's width its weight. A variable scoped to strokes is a width
  // whatever it is called, and with no scope to go by, `stroke` or `border` in the name
  // (`border-weight`) says it is not a font weight: it falls through to the sizes.
  { scopes: ['STROKE_FLOAT'], name: WEIGHT, unit: 'px', why: 'a stroke weight is a width' },
  { name: WEIGHT, not: STROKE, unit: '', why: 'font weights are unitless' },
  { scopes: ['OPACITY'], unit: '', why: 'opacity is a ratio' },
  { name: /(^|-)(opacity|alpha)(-|$)/, unit: '', why: 'opacity is a ratio' },
  { name: /(^|-)(ratio|multiplier|z-index|count|opsz)(-|$)/, unit: '', why: 'ratios, counts, and optical sizes are unitless' },
  // `scale` only at the end (`hover-scale`, `scale-factor`): a group named Scale often
  // holds a spacing scale in pixels (`scale-25`).
  { name: /(^|-)scale(-factor)?$/, unit: '', why: 'scale factors are unitless' },
  // A line height kept in percent (145) is written as the ratio CSS prefers (1.45).
  { name: /(^|-)(line-height|leading)-(percent|percentage|pct)(-|$)/, factor: 0.01, unit: '', why: 'a line height in percent becomes a ratio' },
  { name: /(^|-)(percent|percentage|pct)(-|$)/, unit: '%', why: 'a percentage keeps %' },
  // Line height: Figma variables hold pixels (24), but a small number (1.5) is a ratio.
  { scopes: ['LINE_HEIGHT'], test: (n) => n <= 4, unit: '', why: 'a small line height is a ratio' },
  { name: /(^|-)(line-height|leading)(-|$)/, test: (n) => n <= 4, unit: '', why: 'a small line height is a ratio' },
  // Everything else is a size: spacing, radius, font size, line height in pixels, letter
  // spacing, stroke width, breakpoints.
  { unit: 'px', why: 'sizes become px' },
];

// The first rule that matches a number token. `name` is the kebab-cased Figma path.
export function unitRule({ name, scopes = [], value }, rules = UNIT_RULES) {
  for (const rule of rules) {
    if (rule.scopes && !rule.scopes.some((s) => scopes.includes(s))) continue;
    if (rule.name && !rule.name.test(name)) continue;
    if (rule.not && rule.not.test(name)) continue;
    if (rule.test && !rule.test(value)) continue;
    return rule;
  }
  return { unit: '' };
}

// The unit for one number token.
export const unitFor = (token, rules = UNIT_RULES) => unitRule(token, rules).unit;

// ---- strings --------------------------------------------------------------------------
//
// Figma holds font weights as style names (`SemiBold`), and CSS `font-weight` needs a
// number. A string token is a weight when one of WEIGHT_TOKEN's conditions holds; its
// value is then looked up in FONT_WEIGHTS (case, spaces, and dashes ignored). A value not
// in the table, such as `Italic`, stays a quoted string.
export const WEIGHT_TOKEN = { scopes: ['FONT_WEIGHT', 'FONT_STYLE'], name: WEIGHT };

export const FONT_WEIGHTS = {
  thin: 100,
  hairline: 100,
  extralight: 200,
  ultralight: 200,
  light: 300,
  regular: 400,
  normal: 400,
  book: 400,
  medium: 500,
  semibold: 600,
  demibold: 600,
  bold: 700,
  extrabold: 800,
  ultrabold: 800,
  black: 900,
  heavy: 900,
};

// The number for a weight token's value, or undefined when the token is not a weight or
// the value is not a weight name.
export function weightFor({ name, scopes = [], value }) {
  const isWeight = WEIGHT_TOKEN.scopes.some((s) => scopes.includes(s)) || WEIGHT_TOKEN.name.test(name);
  if (!isWeight) return undefined;
  return FONT_WEIGHTS[String(value).toLowerCase().replace(/[\s_-]+/g, '')];
}
