import { jsx, jsxs } from 'react/jsx-runtime';
import { useSyncExternalStore } from 'react';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@hermes/plugin-sdk';

export function ChatAgeTypographySettings({ chatAgeTypography }) {
  const weight = useSyncExternalStore(chatAgeTypography.subscribe, chatAgeTypography.getSnapshot);
  const error = useSyncExternalStore(chatAgeTypography.subscribe, chatAgeTypography.getError);
  return jsxs('section', {
    style: { display: 'flex', flexDirection: 'column', gap: '12px' },
    children: [
      jsx('h3', { id: 'hdes-chat-age-label', className: 'text-base font-medium', children: 'Chat age font weight' }),
      jsxs(Select, {
        value: weight === null ? 'default' : String(weight),
        onValueChange: value => chatAgeTypography.set(value === 'default' ? null : value),
        children: [
          jsx(SelectTrigger, {
            'aria-labelledby': 'hdes-chat-age-label',
            'aria-describedby': error ? 'hdes-chat-age-help hdes-chat-age-error' : 'hdes-chat-age-help',
            'aria-invalid': Boolean(error),
            style: { width: '100%', maxWidth: '240px' },
            children: jsx(SelectValue, {}),
          }),
          jsxs(SelectContent, { children: [
            jsx(SelectItem, { value: 'default', children: 'Hermes default' }),
            ...Array.from({ length: 9 }, (_, index) => {
              const value = String((index + 1) * 100);
              return jsx(SelectItem, { value, children: value }, value);
            }),
          ] }),
        ],
      }),
      jsx('p', {
        id: 'hdes-chat-age-help', className: 'text-sm',
        style: { color: 'var(--ui-text-secondary)' },
        children: 'Changes only the age after Portal chat titles. Applied immediately and saved locally. Titles, agent names and live status stay unchanged. Hermes default restores the native weight.',
      }),
      error ? jsx('p', { id: 'hdes-chat-age-error', role: 'alert', className: 'text-sm', children: error }) : null,
    ],
  });
}
