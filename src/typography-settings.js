import { jsx, jsxs } from 'react/jsx-runtime';
import { useState, useSyncExternalStore } from 'react';
import { Button, Input } from '@hermes/plugin-sdk';

function TypographyField({ typography, saved, error, field, label, inputMode, id }) {
  const [draft, setDraft] = useState(null);
  const errorId = `hdes-${id}-${field}-error`;
  return jsxs('form', {
    className: 'flex flex-wrap items-end gap-3',
    style: { display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: '12px' },
    onSubmit: (event) => {
      event.preventDefault();
      if (typography.set(field, draft ?? saved)) setDraft(null);
    },
    children: [
      jsxs('label', {
        className: 'flex flex-col gap-2 text-sm',
        style: { display: 'flex', flexDirection: 'column', gap: '8px', maxWidth: '100%' },
        children: [label, jsx(Input, {
          type: 'text', inputMode, placeholder: 'Hermes default',
          value: draft ?? (saved === null ? '' : String(saved)),
          onChange: (event) => setDraft(event.target.value),
          'aria-describedby': error ? `hdes-${id}-typography-help ${errorId}` : `hdes-${id}-typography-help`,
          'aria-invalid': Boolean(error),
        })],
      }),
      jsx(Button, { type: 'submit', children: 'Apply', 'aria-label': `Apply ${label}` }),
      jsx(Button, {
        type: 'button', variant: 'outline', children: 'Hermes default', 'aria-label': `Reset ${label} to Hermes default`,
        onClick: () => { if (typography.set(field, null)) setDraft(null); },
      }),
      error ? jsx('p', { id: errorId, role: 'alert', className: 'w-full text-sm', children: error }) : null,
    ],
  });
}

export function TypographySettings({ typography, fields, id, title, help }) {
  const values = useSyncExternalStore(typography.subscribe, typography.getSnapshot);
  const errors = useSyncExternalStore(typography.subscribe, typography.getErrors);
  return jsxs('section', {
    className: 'flex flex-col gap-3',
    style: { display: 'flex', flexDirection: 'column', gap: '12px' },
    children: [
      jsx('h3', { className: 'text-base font-medium', children: title }),
      ...fields.map((props) => jsx(TypographyField, {
        ...props, id, typography, saved: values[props.field], error: errors[props.field],
      }, props.field)),
      jsx('p', {
        id: `hdes-${id}-typography-help`, className: 'text-sm',
        style: { color: 'var(--ui-text-secondary)' },
        children: help,
      }),
    ],
  });
}