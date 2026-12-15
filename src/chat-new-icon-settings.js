import { jsx, jsxs } from 'react/jsx-runtime';
import { useSyncExternalStore } from 'react';
import { Switch } from '@hermes/plugin-sdk';

export function ChatNewIconSettings({ newChatIcon }) {
  const enabled = useSyncExternalStore(newChatIcon.subscribe, newChatIcon.getSnapshot);
  const error = useSyncExternalStore(newChatIcon.subscribe, newChatIcon.getError);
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
      error ? jsx('p', { role: 'alert', children: error }) : null,
    ],
  });
}
