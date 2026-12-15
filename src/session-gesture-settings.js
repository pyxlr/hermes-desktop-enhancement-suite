import { jsx, jsxs } from 'react/jsx-runtime';
import { useSyncExternalStore } from 'react';
import { Switch } from '@hermes/plugin-sdk';

export function SessionGestureSettings({ shiftPin }) {
  const enabled = useSyncExternalStore(shiftPin.subscribe, shiftPin.getSnapshot);
  const error = useSyncExternalStore(shiftPin.subscribe, shiftPin.getError);
  return jsxs('section', {
    className: 'mt-6 flex flex-col gap-3',
    children: [
      jsx('h3', { className: 'text-base font-medium', children: 'Chat sidebar shortcuts' }),
      jsxs('label', { className: 'flex items-center gap-2 text-sm', children: [
        jsx(Switch, { checked: enabled, onCheckedChange: (value) => shiftPin.set(value), 'aria-label': 'Pin chats with Shift + left click' }),
        'Pin chats with Shift + left click',
      ] }),
      jsx('p', { className: 'text-sm', style: { color: 'var(--ui-text-secondary)' }, children: 'Toggle pinning for stored chats in the redesigned sidebar. Uses the native Hermes row action; Ctrl, Alt and Meta shortcuts and embedded controls are unchanged. Does not pin messages inside a conversation.' }),
      error ? jsx('p', { role: 'alert', children: error }) : null,
    ],
  });
}
