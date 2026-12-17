import { jsx, jsxs } from 'react/jsx-runtime';
import { useSyncExternalStore } from 'react';
import { Switch } from '@hermes/plugin-sdk';

export function SessionProjectDropSettings({ sessionProjectDrop }) {
  const enabled = useSyncExternalStore(sessionProjectDrop.subscribe, sessionProjectDrop.getSnapshot);
  const error = useSyncExternalStore(sessionProjectDrop.subscribe, sessionProjectDrop.getError);
  return jsxs('section', {
    style: { display: 'flex', flexDirection: 'column', gap: '12px' },
    children: [
      jsx('h3', { className: 'text-base font-medium', children: 'Drag chats into projects' }),
      jsxs('label', { style: { display: 'flex', alignItems: 'center', gap: '8px' }, children: [
        jsx(Switch, { checked: enabled, onCheckedChange: (value) => sessionProjectDrop.set(value),
          'aria-label': 'Drag chats into project folders' }), 'Drag chats into project folders',
      ] }),
      jsx('p', { className: 'text-sm', style: { color: 'var(--ui-text-secondary)' },
        children: 'Drop a chat on a project folder of its own agent to move it there through the native Move to project action. Other drags, file drops and tab drags are unchanged.' }),
      error ? jsx('p', { role: 'alert', children: error }) : null,
    ],
  });
}
