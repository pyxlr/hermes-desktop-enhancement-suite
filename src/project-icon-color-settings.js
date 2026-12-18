import { jsx, jsxs } from 'react/jsx-runtime';
import { useSyncExternalStore } from 'react';
import { Button, Input, Switch } from '@hermes/plugin-sdk';

export function ProjectIconColorSettings({ projectIconColor }) {
  const { enabled, color } = useSyncExternalStore(projectIconColor.subscribe, projectIconColor.getSnapshot);
  const error = useSyncExternalStore(projectIconColor.subscribe, projectIconColor.getError);
  return jsxs('section', {
    style: { display: 'flex', flexDirection: 'column', gap: '12px' },
    children: [
      jsx('h3', { className: 'text-base font-medium', children: 'Default project folder icon color' }),
      jsxs('label', { style: { display: 'flex', alignItems: 'center', gap: '8px' }, children: [
        jsx(Switch, { checked: enabled, onCheckedChange: value => projectIconColor.set({ enabled: value }),
          'aria-label': 'Use custom project folder icon color' }),
        'Use a custom default for projects without their own color',
      ] }),
      jsxs('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }, children: [
        jsxs('label', { style: { display: 'flex', alignItems: 'center', gap: '8px' }, children: [
          'Folder icon color', jsx(Input, { type: 'color', value: color ?? '#ffffff',
            'aria-label': 'Project folder icon color', 'aria-describedby': 'hdes-project-icon-color-help',
            style: { width: '48px', height: '32px', padding: '2px' },
            onChange: event => projectIconColor.set({ color: event.target.value }) }),
        ] }),
        jsx('span', { className: 'text-sm', children: color ?? 'Hermes default' }),
        jsx(Button, { type: 'button', variant: 'outline',
          'aria-label': 'Reset project folder icon color to Hermes default',
          onClick: () => projectIconColor.set({ enabled: false, color: null }), children: 'Hermes default' }),
      ] }),
      jsx('p', { id: 'hdes-project-icon-color-help', className: 'text-sm',
        style: { color: 'var(--ui-text-secondary)' },
        children: 'Set individual project colors directly in the Chats sidebar: right-click a project folder or open its ⋯ menu, then choose Appearance and a color. Individual colors always take priority. This switch sets only the fallback for projects without their own color. Disabling keeps your selection; Hermes default clears it. Project data and other icons stay unchanged.' }),
      error ? jsx('p', { role: 'alert', children: error }) : null,
    ],
  });
}
