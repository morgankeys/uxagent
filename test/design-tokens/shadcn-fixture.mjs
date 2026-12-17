// The shadcn quickstart export, the starter config, and a slice of Tailwind 4's theme, for
// the Tailwind engine tests.
import { color, makeProject, modeFile, token } from './helpers.mjs';

const neutral900 = color(0.090196, 0.090196, 0.090196, 1, '#171717');
const neutral200 = color(0.898039, 0.898039, 0.898039, 1, '#E5E5E5');
const white = color(1, 1, 1);

// The quickstart file's shape, as Figma exports it: aliases carry their resolved value
// and Figma's alias data, and every variable declares its web name.
export function shadcnExports() {
  const tailwind = {
    color: {
      neutral: {
        200: token('color', neutral200, { web: 'var(--color-neutral-200)', hidden: true }),
        900: token('color', neutral900, { web: 'var(--color-neutral-900)', hidden: true }),
      },
      white: token('color', white, { web: 'var(--color-white)', hidden: true }),
    },
    text: { sm: token('number', 14, { web: 'var(--text-sm)', hidden: true }) },
  };
  const tw = (p) => ({ aliasData: ['Tailwind', p] });
  const theme = (dark) => ({
    color: {
      primary: token('color', dark ? neutral200 : neutral900, { web: 'var(--shadcnui-color-primary)', scopes: ['FRAME_FILL'], ...tw(dark ? 'color/neutral/200' : 'color/neutral/900') }),
      'primary-foreground': token('color', dark ? neutral900 : white, { web: 'var(--shadcnui-color-primary-foreground)', ...tw(dark ? 'color/neutral/900' : 'color/white') }),
      // Light aliases a primitive; Dark is translucent white, a raw value.
      border: token('color', dark ? color(1, 1, 1, 0.1) : neutral200, { web: 'var(--shadcnui-color-border)', ...(dark ? {} : tw('color/neutral/200')) }),
    },
    radius: {
      base: token('number', 10, { web: 'var(--shadcnui-radius)', scopes: ['CORNER_RADIUS'] }),
      md: token('number', 8, { web: 'var(--shadcnui-radius-md)', scopes: ['CORNER_RADIUS'] }),
      xs: token('number', 2, { web: 'var(--shadcnui-radius-xs)', scopes: ['CORNER_RADIUS'], ...tw('radius/xs') }),
    },
    font: { sans: token('string', 'Geist', { web: 'var(--shadcnui-font-sans)', scopes: ['FONT_FAMILY'] }) },
    // The kit's own type scale aliases Tailwind's: written as values, so the bridge's
    // --text-sm: var(--shadcnui-text-sm) cannot loop.
    text: { sm: token('number', 14, { web: 'var(--shadcnui-text-sm)', scopes: ['FONT_SIZE'], ...tw('text/sm') }) },
    'line-height': { sm: token('number', 20, { web: 'var(--shadcnui-text-sm--line-height)', scopes: ['LINE_HEIGHT'], ...tw('line-height/sm') }) },
    'font-weight': { medium: token('number', 500, { web: 'var(--shadcnui-font-weight-medium)', scopes: ['FONT_WEIGHT'], ...tw('font-weight/medium') }) },
    gap: token('number', 16, { web: 'var(--shadcnui-gap)', scopes: ['GAP'], ...tw('spacing/4') }),
    'figma-only': {
      'ring-focus': token('color', color(0.63, 0.63, 0.63, 0.5), { web: 'color-mix(in oklab, var(--ring) 50%, transparent)', hidden: true }),
    },
  });
  const custom = { color: { brand: { 500: token('color', color(0.2, 0.4, 0.8), { web: 'var(--shadcnui-color-brand-500)' }) } } };
  return {
    'Tailwind.zip': { 'Value.tokens.json': modeFile('Value', tailwind) },
    'Theme.zip': { 'Light.tokens.json': modeFile('Light', theme(false)), 'Dark.tokens.json': modeFile('Dark', theme(true)) },
    'Custom.zip': { 'Value.tokens.json': modeFile('Value', custom) },
  };
}

// The starter config.
export const STARTER = { engine: 'tailwind', namespace: 'shadcnui', collections: { Theme: { modes: { Dark: '.dark' }, exclude: ['figma-only/*'] } } };

// A slice of Tailwind 4's theme.css.
export const TAILWIND_THEME = `@theme default {
  --color-neutral-200: oklch(92.2% 0 none);
  --color-neutral-900: oklch(20.5% 0 none);
  --color-white: #fff;
  --spacing: 0.25rem;
  --text-sm: 0.875rem;
  --text-sm--line-height: calc(1.25 / 0.875);
  --font-weight-medium: 500;
  --radius-xs: 0.125rem;
}
`;

export function project(tokens = STARTER, zips = shadcnExports(), { tailwind = TAILWIND_THEME } = {}) {
  const p = makeProject(zips, { usageMap: null });
  p.write('.uxagent/config.json', JSON.stringify({ version: 2, tokens }, null, 2));
  if (tailwind) {
    p.write('node_modules/tailwindcss/theme.css', tailwind);
    p.write('node_modules/tailwindcss/package.json', JSON.stringify({ name: 'tailwindcss', version: '4.3.5' }));
  }
  return p;
}

