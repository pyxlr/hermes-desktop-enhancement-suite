import { jsx, jsxs } from 'react/jsx-runtime';
import { useSyncExternalStore } from 'react';
import { Switch } from '@hermes/plugin-sdk';

export function InboxSettings({ inbox }) {
  const enabled = useSyncExternalStore(inbox.subscribe, inbox.getSnapshot);
  const error = useSyncExternalStore(inbox.subscribe, inbox.getError);
  return jsxs('section', {
    style: { display: 'flex', flexDirection: 'column', gap: '12px' },
    children: [
      jsx('h3', { className: 'text-base font-medium', children: 'Dynamic Inbox' }),
      jsxs('label', { style: { display: 'flex', alignItems: 'center', gap: '8px' }, children: [
        jsx(Switch, { checked: enabled, onCheckedChange: value => inbox.set(value),
          'aria-label': 'Enable Dynamic Inbox' }), 'Enable Dynamic Inbox',
      ] }),
      jsx('p', { className: 'text-sm', style: { color: 'var(--ui-text-secondary)' },
        children: 'Show verified working chats above Pinned and Sessions. Settle, Undo and Snooze manage attention without deleting chats or stopping work. Turn off other plugins’ Inbox first. Saved decisions remain when disabled.' }),
      error ? jsx('p', { role: 'alert', children: error }) : null,
    ],
  });
}
