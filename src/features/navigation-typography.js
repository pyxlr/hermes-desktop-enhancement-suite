import { createTypography, parseFontSize, parseFontWeight } from './typography.js';

export const NAVIGATION_FONT_SIZE_KEY = 'navigation-font-size.v1';
export const NAVIGATION_FONT_WEIGHT_KEY = 'navigation-font-weight.v1';

const FIELDS = {
  size: { key: NAVIGATION_FONT_SIZE_KEY, parse: parseFontSize, name: 'navigation font size' },
  weight: { key: NAVIGATION_FONT_WEIGHT_KEY, parse: parseFontWeight, name: 'navigation font weight' },
};

export function navigationTypographyCSS({ size, weight }) {
  const rules = [size === null ? '' : `font-size: ${size}px !important; line-height: normal;`,
    weight === null ? '' : `font-weight: ${weight} !important;`].filter(Boolean).join(' ');
  if (!rules) return '';
  return `:root[data-shell='portal'] [data-slot='global-nav'] .portal-nav-row-label { ${rules} }\n`;
}

export function createNavigationTypography(ctx) {
  return createTypography(ctx, { fields: FIELDS, css: navigationTypographyCSS,
    id: 'navigation-typography', surface: 'navigation labels' });
}
