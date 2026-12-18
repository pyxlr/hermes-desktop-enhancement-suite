import { jsx } from 'react/jsx-runtime';
import { TypographySettings } from './typography-settings.js';

const FIELDS = [
  { field: 'size', label: 'Tab font size (px)', inputMode: 'decimal' },
  { field: 'weight', label: 'Tab font weight', inputMode: 'numeric' },
];

export function TabTypographySettings({ tabTypography }) {
  return jsx(TypographySettings, { typography: tabTypography, fields: FIELDS, id: 'tab', title: 'Tab bar text',
    help: 'Size 8–20 px, weight 100–900 in steps of 100. Each value applies immediately, is saved locally and resets separately. Only tab titles change; tab icons, sidebar and chat text stay unchanged.',
  });
}
