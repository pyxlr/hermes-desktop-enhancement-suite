import { jsx } from 'react/jsx-runtime';
import { TypographySettings } from './typography-settings.js';

const FIELDS = [
  { field: 'size', label: 'Main sidebar font size (px)', inputMode: 'decimal' },
  { field: 'weight', label: 'Main sidebar font weight', inputMode: 'numeric' },
];

export function NavigationTypographySettings({ navigationTypography }) {
  return jsx(TypographySettings, { typography: navigationTypography, fields: FIELDS,
    id: 'navigation', title: 'Main sidebar text',
    help: 'Size 8-20 px, weight 100-900 in steps of 100. Each value applies immediately, is saved locally and resets separately. Only main navigation labels change; icons, counts, brand and chats sidebar stay unchanged. Long labels may truncate earlier.',
  });
}
