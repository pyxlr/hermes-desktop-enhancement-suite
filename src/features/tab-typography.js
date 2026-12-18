import { createTypography, parseFontSize, parseFontWeight } from './typography.js';

export const TAB_FONT_SIZE_KEY = 'tab-font-size.v1';
export const TAB_FONT_WEIGHT_KEY = 'tab-font-weight.v1';

export { parseFontSize as parseTabFontSize, parseFontWeight as parseTabFontWeight } from './typography.js';

const FIELDS = {
  size: { key: TAB_FONT_SIZE_KEY, parse: parseFontSize, name: 'tab font size' },
  weight: { key: TAB_FONT_WEIGHT_KEY, parse: parseFontWeight, name: 'tab font weight' },
};

// Only tab title text: PaneTab labels and the single-tab band pill title.
// Lead icons, agent avatars and close buttons sit outside both; !important beats the label's font-medium utility.
export function tabTypographyCSS({ size, weight }) {
  const rules = [size === null ? '' : `font-size: ${size}px !important;`,
    weight === null ? '' : `font-weight: ${weight} !important;`].filter(Boolean).join(' ');
  if (!rules) return '';
  const label = "[data-slot='pane-tab'] [data-slot='pane-tab-label']";
  return `${label}, ${label} *, [data-slot='portal-session-tab'] .portal-session-tab-title { ${rules} }\n`;
}

export function createTabTypography(ctx) {
  return createTypography(ctx, { fields: FIELDS, css: tabTypographyCSS, id: 'tab-typography', surface: 'tabs' });
}