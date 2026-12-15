import { jsx, jsxs } from 'react/jsx-runtime';
import { useSyncExternalStore } from 'react';
import { Button, Input, Switch } from '@hermes/plugin-sdk';

export function ChatNewIconSettings({ newChatIcon }) {
  const enabled = useSyncExternalStore(newChatIcon.subscribe, newChatIcon.getSnapshot);
  const error = useSyncExternalStore(newChatIcon.subscribe, newChatIcon.getError);
  const color = useSyncExternalStore(newChatIcon.subscribe, newChatIcon.getColor);
  return jsxs('section', {
    className: 'flex flex-col gap-3',
    children: [
      jsx('h3', { className: 'text-base font-medium', children: 'New chat in header' }),
      jsxs('label', { className: 'flex items-center gap-2 text-sm', children: [
        jsx(Switch, { checked: enabled, onCheckedChange: (value) => newChatIcon.set(value),
          'aria-label': 'Show new chat as a header icon' }),
        'Show new chat as a header icon',
      ] }),
      jsx('p', { className: 'text-sm', style: { color: 'var(--ui-text-secondary)' },
        children: 'Replace the New chat text button with the first icon in the Chats header, before Read, Filter and Search. Uses the native chat action and keeps the agent picker available.' }),
      jsxs('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '12px' }, children: [
        jsxs('label', { style: { display: 'flex', alignItems: 'center', gap: '8px' }, children: [
          'Icon background color', jsx(Input, { type: 'color', value: color ?? '#ffffff',
            'aria-label': 'New chat icon background color',
            style: { width: '48px', height: '32px', padding: '2px' },
            onChange: (event) => newChatIcon.setColor(event.target.value) }),
        ] }),
        jsx('span', { className: 'text-sm', children: color ?? 'Hermes default' }),
        jsx(Button, { type: 'button', variant: 'outline', onClick: () => newChatIcon.setColor(null),
          children: 'Hermes default' }),
      ] }),
      error ? jsx('p', { role: 'alert', children: error }) : null,
    ],
  });
}
