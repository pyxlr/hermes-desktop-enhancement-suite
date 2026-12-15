import { jsx, jsxs } from 'react/jsx-runtime';
import { useState, useSyncExternalStore } from 'react';
import { Button, Input, Switch } from '@hermes/plugin-sdk';

export function HoverSettings({ hover }) {
  const saved = useSyncExternalStore(hover.subscribe, hover.getSnapshot);
  const error = useSyncExternalStore(hover.subscribe, hover.getError);
  const [draft, setDraft] = useState(null);
  const value = draft ?? saved;
  const update = (key, next) => setDraft({ ...value, [key]: next });
  return jsxs('form', {
    className: 'mt-6 flex flex-col gap-3',
    style: { display: 'flex', flexDirection: 'column', gap: '12px' },
    onSubmit: (event) => { event.preventDefault(); if (hover.set(value)) setDraft(null); },
    children: [
      jsx('h3', { className: 'text-base font-medium', children: 'Expand navigation on hover' }),
      jsxs('label', { className: 'flex items-center gap-2 text-sm', children: [
        jsx(Switch, { checked: value.enabled, onCheckedChange: (checked) => update('enabled', checked), 'aria-label': 'Enable hover expansion' }),
        'Enable hover expansion',
      ] }),
      ...[['expandDelay', 'Expand delay (ms)'], ['collapseDelay', 'Collapse delay (ms)']].map(([key, label]) => jsxs('label', {
        className: 'flex flex-col gap-2 text-sm', children: [label, jsx(Input, {
          type: 'text', inputMode: 'numeric', value: String(value[key]),
          onChange: (event) => update(key, event.target.value), 'aria-invalid': Boolean(error),
        })],
      }, key)),
      jsx(Button, { type: 'submit', children: 'Apply hover settings' }),
      jsx('p', { className: 'text-sm', style: { color: 'var(--ui-text-secondary)' },
        children: '0–10000 ms per delay. Only automatically opened navigation closes on mouse leave. Keyboard focus keeps it open. Compact windows and classic shell are unchanged.',
      }),
      error ? jsx('p', { role: 'alert', children: error }) : null,
    ],
  });
}
