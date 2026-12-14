import { jsxs, jsx } from 'react/jsx-runtime';
import { PLUGIN_NAME } from './metadata.js';

export function SettingsPage() {
  return jsxs('section', {
    className: 'h-full overflow-auto p-4',
    'aria-label': 'HDEP settings',
    children: [
      jsx('h2', { className: 'text-lg font-medium', children: PLUGIN_NAME }),
      jsx('p', {
        className: 'mt-2 text-sm',
        style: { color: 'var(--ui-text-secondary)' },
        children: 'HDEP is ready. No GUI enhancements are configured yet.',
      }),
      jsx('p', {
        className: 'mt-2 text-sm',
        style: { color: 'var(--ui-text-secondary)' },
        children: 'This initial version leaves the Hermes interface unchanged.',
      }),
    ],
  });
}
