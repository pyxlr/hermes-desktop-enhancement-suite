import { jsx, jsxs } from 'react/jsx-runtime';
import { useState, useSyncExternalStore } from 'react';
import { Button, Input } from '@hermes/plugin-sdk';

const FIELDS = [
  { field: 'size', label: 'Tab font size (px)', inputMode: 'decimal' },
  { field: 'weight', label: 'Tab font weight', inputMode: 'numeric' },
];

function TabTypographyField({ tabTypography, saved, error, field, label, inputMode }) {
  const [draft, setDraft] = useState(null);
  const errorId = `hdes-tab-${field}-error`;
  return jsxs('form', {
    className: 'flex flex-wrap items-end gap-3',
    onSubmit: (event) => {
      event.preventDefault();
      if (tabTypography.set(field, draft ?? saved)) setDraft(null);
    },
    children: [
      jsxs('label', {
        className: 'flex flex-col gap-2 text-sm',
        children: [label, jsx(Input, {
          type: 'text', inputMode, placeholder: 'Hermes default',
          value: draft ?? (saved === null ? '' : String(saved)),
          onChange: (event) => setDraft(event.target.value),
          'aria-describedby': error ? `hdes-tab-typography-help ${errorId}` : 'hdes-tab-typography-help',
          'aria-invalid': Boolean(error),
        })],
      }),
      jsx(Button, { type: 'submit', children: 'Apply', 'aria-label': `Apply ${label}` }),
      jsx(Button, {
        type: 'button', variant: 'outline', children: 'Hermes default', 'aria-label': `Reset ${label} to Hermes default`,
        onClick: () => { if (tabTypography.set(field, null)) setDraft(null); },
      }),
      error ? jsx('p', { id: errorId, role: 'alert', className: 'w-full text-sm', children: error }) : null,
    ],
  });
}

export function TabTypographySettings({ tabTypography }) {
  const values = useSyncExternalStore(tabTypography.subscribe, tabTypography.getSnapshot);
  const errors = useSyncExternalStore(tabTypography.subscribe, tabTypography.getErrors);
  return jsxs('section', {
    className: 'flex flex-col gap-3',
    style: { display: 'flex', flexDirection: 'column', gap: '12px' },
    children: [
      jsx('h3', { className: 'text-base font-medium', children: 'Tab bar text' }),
      ...FIELDS.map((props) => jsx(TabTypographyField, {
        ...props, tabTypography, saved: values[props.field], error: errors[props.field],
      }, props.field)),
      jsx('p', {
        id: 'hdes-tab-typography-help', className: 'text-sm',
        style: { color: 'var(--ui-text-secondary)' },
        children: 'Size 8–20 px, weight 100–900 in steps of 100. Each value applies immediately, is saved locally and resets separately. Only tab titles change; tab icons, sidebar and chat text stay unchanged.',
      }),
    ],
  });
}
