// Which unit a `number` token gets in CSS. Figma exports every dimension as a unitless
// number, so this table decides. It is the only place the decision is made: change a row
// here to change it for the whole build.
//
// Rules are tried in order and the first match wins. A rule matches when every condition
// it sets holds:
//   scopes  the token's Figma scopes include one of these (`com.figma.scopes`)
//   name    the token's CSS name, after `--<namespace>-`, matches this pattern
//   test    a function of the number, for rules that depend on the value
// `unit` is what is appended: 'px', or '' for unitless.
export const UNIT_RULES = [
  { scopes: ['FONT_WEIGHT'], unit: '', why: 'font weights are unitless' },
  { name: /(^|-)(font-)?weight(-|$)/, unit: '', why: 'font weights are unitless' },
  { scopes: ['OPACITY'], unit: '', why: 'opacity is a ratio' },
  { name: /(^|-)(opacity|alpha)(-|$)/, unit: '', why: 'opacity is a ratio' },
  { name: /(^|-)(ratio|scale|multiplier|z-index|count)(-|$)/, unit: '', why: 'ratios, scale factors, and counts are unitless' },
  // Line height: Figma variables hold pixels (24), but a small number (1.5) is a ratio.
  { scopes: ['LINE_HEIGHT'], test: (n) => n <= 4, unit: '', why: 'a small line height is a ratio' },
  { name: /(^|-)(line-height|leading)(-|$)/, test: (n) => n <= 4, unit: '', why: 'a small line height is a ratio' },
  // Everything else is a size: spacing, radius, font size, line height in pixels, letter
  // spacing, stroke width, breakpoints.
  { unit: 'px', why: 'sizes become px' },
];

// The unit for one number token. `name` is the CSS name without `--<namespace>-`.
export function unitFor({ name, scopes = [], value }, rules = UNIT_RULES) {
  for (const rule of rules) {
    if (rule.scopes && !rule.scopes.some((s) => scopes.includes(s))) continue;
    if (rule.name && !rule.name.test(name)) continue;
    if (rule.test && !rule.test(value)) continue;
    return rule.unit;
  }
  return '';
}
