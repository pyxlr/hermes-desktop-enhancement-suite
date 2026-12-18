import { jsx, jsxs } from 'react/jsx-runtime';
import { useState, useSyncExternalStore } from 'react';
import { Button, Input } from '@hermes/plugin-sdk';

const FIELDS = [
  { field: 'padding', label: 'Sidebar padding per side (px)', inputMode: 'decimal' },
  { field: 'indent', label: 'Project chat indentation (px)', inputMode: 'decimal' },
  { field: 'rowSpacing', label: 'Extra vertical spacing between chat entries (px)', inputMode: 'decimal' },
];

function SidebarSpacingField({ sidebarSpacing, saved, error, field, label, inputMode }) {
  const [draft, setDraft] = useState(null);
  const errorId = `hdes-sidebar-${field}-error`;
  return jsxs('form', {
    className: 'flex flex-wrap items-end gap-3',
    onSubmit: (event) => {
      event.preventDefault();
      if (sidebarSpacing.set(field, draft ?? saved)) setDraft(null);
    },
    children: [
      jsxs('label', {
        className: 'flex flex-col gap-2 text-sm',
        children: [label, jsx(Input, {
          type: 'text', inputMode, placeholder: 'Hermes default',
          value: draft ?? (saved === null ? '' : String(saved)),
          onChange: (event) => setDraft(event.target.value),
          'aria-describedby': error ? `hdes-sidebar-typography-help ${errorId}` : 'hdes-sidebar-typography-help',
          'aria-invalid': Boolean(error),
        })],
      }),
      jsx(Button, { type: 'submit', children: 'Apply', 'aria-label': `Apply ${label}` }),
      jsx(Button, {
        type: 'button', variant: 'outline', children: 'Hermes default', 'aria-label': `Reset ${label} to Hermes default`,
        onClick: () => { if (sidebarSpacing.set(field, null)) setDraft(null); },
      }),
      error ? jsx('p', { id: errorId, role: 'alert', className: 'w-full text-sm', children: error }) : null,
    ],
  });
}

export function SidebarSpacingSettings({ sidebarSpacing }) {
  const values = useSyncExternalStore(sidebarSpacing.subscribe, sidebarSpacing.getSnapshot);
  const errors = useSyncExternalStore(sidebarSpacing.subscribe, sidebarSpacing.getErrors);
  return jsxs('section', {
    className: 'flex flex-col gap-3',
    style: { display: 'flex', flexDirection: 'column', gap: '12px' },
    children: [
      jsx('h3', { className: 'text-base font-medium', children: 'Chats sidebar spacing' }),
      ...FIELDS.map((props) => jsx(SidebarSpacingField, {
        ...props, sidebarSpacing, saved: values[props.field], error: errors[props.field],
      }, props.field)),
      jsx('p', {
        id: 'hdes-sidebar-typography-help', className: 'text-sm',
        style: { color: 'var(--ui-text-secondary)' },
        children: '0–48 px. Padding changes the left and right edges of the Portal chats sidebar content. Indentation changes only chats inside project folders. Vertical spacing adds space around native chat entries without changing their titles or selection. Each value is saved locally and resets separately; blank uses the Hermes default. The classic sidebar and Inbox behavior stay unchanged.',
      }),
    ],
  });
}