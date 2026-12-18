import { jsx, jsxs } from 'react/jsx-runtime';
import { useState, useSyncExternalStore } from 'react';
import { Button, Input } from '@hermes/plugin-sdk';

const FIELDS = [
  { field: 'size', label: 'Project name font size (px)', inputMode: 'decimal' },
  { field: 'weight', label: 'Project name font weight', inputMode: 'numeric' },
  { field: 'color', label: 'Project name font color' },
];

function ProjectTypographyField({ projectTypography, saved, error, field, label, inputMode }) {
  const [draft, setDraft] = useState(null);
  const errorId = `hdes-project-${field}-error`;
  return jsxs('form', {
    className: 'flex flex-wrap items-end gap-3',
    onSubmit: (event) => {
      event.preventDefault();
      if (projectTypography.set(field, draft ?? saved)) setDraft(null);
    },
    children: [
      jsxs('label', {
        className: 'flex flex-col gap-2 text-sm',
        children: [label, jsx(Input, {
          type: 'text', inputMode, placeholder: field === 'color' ? 'Hermes default (#RRGGBB)' : 'Hermes default',
          value: draft ?? (saved === null ? '' : String(saved)),
          onChange: (event) => setDraft(event.target.value),
          'aria-describedby': error ? `hdes-project-typography-help ${errorId}` : 'hdes-project-typography-help',
          'aria-invalid': Boolean(error),
        })],
      }),
      jsx(Button, { type: 'submit', children: 'Apply', 'aria-label': `Apply ${label}` }),
      jsx(Button, {
        type: 'button', variant: 'outline', children: 'Hermes default', 'aria-label': `Reset ${label} to Hermes default`,
        onClick: () => { if (projectTypography.set(field, null)) setDraft(null); },
      }),
      error ? jsx('p', { id: errorId, role: 'alert', className: 'w-full text-sm', children: error }) : null,
    ],
  });
}

export function ProjectTypographySettings({ projectTypography }) {
  const values = useSyncExternalStore(projectTypography.subscribe, projectTypography.getSnapshot);
  const errors = useSyncExternalStore(projectTypography.subscribe, projectTypography.getErrors);
  return jsxs('section', {
    className: 'flex flex-col gap-3',
    style: { display: 'flex', flexDirection: 'column', gap: '12px' },
    children: [
      jsx('h3', { className: 'text-base font-medium', children: 'Project names' }),
      ...FIELDS.map((props) => jsx(ProjectTypographyField, {
        ...props, projectTypography, saved: values[props.field], error: errors[props.field],
      }, props.field)),
      jsx('p', {
        id: 'hdes-project-typography-help', className: 'text-sm',
        style: { color: 'var(--ui-text-secondary)' },
        children: 'Size 8-20 px, weight 100-900 in steps of 100, color #RRGGBB. Each value is saved locally and resets separately. Blank keeps native typography and theme colors. These preferences affect only project names, not chat titles or folder icons.',
      }),
    ],
  });
}