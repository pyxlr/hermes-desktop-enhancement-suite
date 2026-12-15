import { jsx, jsxs } from 'react/jsx-runtime';
import { useSyncExternalStore } from 'react';
import { Switch } from '@hermes/plugin-sdk';

export function SessionGestureSettings({ shiftPin }) {
  const enabled = useSyncExternalStore(shiftPin.subscribe, shiftPin.getSnapshot);
  const error = useSyncExternalStore(shiftPin.subscribe, shiftPin.getError);
  return jsxs('section', {
    className: 'mt-6 flex flex-col gap-3',
    children: [
      jsx('h3', { className: 'text-base font-medium', children: 'Chat pin shortcuts' }),
      jsxs('label', { className: 'flex items-center gap-2 text-sm', children: [
        jsx(Switch, { checked: enabled, onCheckedChange: (value) => shiftPin.set(value), 'aria-label': 'Enable chat pin shortcuts' }),
        'Enable chat pin shortcuts',
      ] }),
      jsx('p', { className: 'text-sm', style: { color: 'var(--ui-text-secondary)' }, children: 'Shift + left click pins sidebar chats. Shift + left click pins or unpins chat tabs through their native context menu, replacing Shift-click tab range selection while enabled. Existing sidebar Ctrl-click behavior is unchanged. Embedded controls and other modifier combinations are unchanged. Does not pin messages inside a conversation.' }),
      error ? jsx('p', { role: 'alert', children: error }) : null,
    ],
  });
}
