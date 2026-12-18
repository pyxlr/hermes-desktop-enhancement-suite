import { jsxs, jsx } from 'react/jsx-runtime';
import { PLUGIN_NAME, PLUGIN_VERSION, PLUGIN_BUILD } from './metadata.js';
import { useState, useSyncExternalStore } from 'react';
import { Button, Input } from '@hermes/plugin-sdk';
import { NavigationTypographySettings } from './navigation-typography-settings.js';
import { HoverSettings } from './hover-settings.js';
import { SessionGestureSettings } from './session-gesture-settings.js';
import { ChatNewIconSettings } from './chat-new-icon-settings.js';
import { PinnedChatDetailsSettings } from './pinned-chat-details-settings.js';
import { SessionProjectDropSettings } from './session-project-drop-settings.js';
import { TabTypographySettings } from './tab-typography-settings.js';
import { InboxSettings } from './inbox-settings.js';
import { SidebarSpacingSettings } from './sidebar-spacing-settings.js';
import { ProjectIconColorSettings } from './project-icon-color-settings.js';
import { ProjectTypographySettings } from './project-typography-settings.js';
import { ChatAgeTypographySettings } from './chat-age-typography-settings.js';

function NavigationSettings({ navigation }) {
  const spacing = useSyncExternalStore(navigation.subscribe, navigation.getSnapshot);
  const error = useSyncExternalStore(navigation.subscribe, navigation.getError);
  const [draft, setDraft] = useState(null);
  return jsxs('section', {
    className: 'flex flex-col gap-2',
    style: { display: 'flex', flexDirection: 'column', gap: '8px' },
    children: [
      jsx('p', {
        className: 'mt-2 text-sm',
        style: { color: 'var(--ui-text-secondary)' },
        children: 'Navigation icon spacing',
      }),
      jsx('p', {
        className: 'mt-2 text-sm',
        style: { color: 'var(--ui-text-secondary)' },
        children: 'Extra horizontal padding on each side of the collapsed navigation. Icon size and vertical spacing stay unchanged.',
      }),
      jsxs('form', {
        className: 'mt-4 flex flex-wrap items-end gap-3',
        onSubmit: (event) => {
          event.preventDefault();
          if (navigation.set(draft ?? spacing)) setDraft(null);
        },
        children: [
          jsxs('label', {
            className: 'flex flex-col gap-2 text-sm',
            children: ['Horizontal padding per side (px)', jsx(Input, {
              type: 'text', inputMode: 'decimal',
              placeholder: 'Hermes default',
              value: draft ?? (spacing === null ? '' : String(spacing)),
              onChange: (event) => setDraft(event.target.value),
              'aria-describedby': 'hdes-navigation-help',
              'aria-invalid': Boolean(error),
            })],
          }),
          jsx(Button, { type: 'submit', children: 'Apply' }),
          jsx(Button, {
            type: 'button', variant: 'outline', children: 'Hermes default',
            'aria-label': 'Reset navigation spacing to Hermes default',
            onClick: () => { if (navigation.set(null)) setDraft(null); },
          }),
        ],
      }),
      jsx('p', {
        id: 'hdes-navigation-help', className: 'mt-3 text-sm',
        style: { color: 'var(--ui-text-secondary)' },
        children: '0–24 px. Applied immediately and saved locally. Expanded navigation stays unchanged. Native window controls may require a wider rail.',
      }),
      error ? jsx('p', { role: 'alert', className: 'mt-3 text-sm', children: error }) : null,
    ],
  });
}

function SettingsGroup({ id, title, children }) {
  return jsxs('section', {
    'aria-labelledby': id,
    className: 'min-w-0 flex flex-col gap-4 rounded-lg border p-4',
    style: { display: 'flex', flexDirection: 'column', gap: '16px', padding: '16px',
      border: '1px solid var(--ui-stroke-secondary)', borderRadius: '8px', minWidth: 0 },
    children: [jsx('h3', { id, className: 'text-base font-medium', children: title }), children],
  });
}

const hint = (text) => jsx('p', {
  className: 'text-sm', style: { color: 'var(--ui-text-secondary)' }, children: text,
});

export function SettingsPage({ navigation, navigationTypography, hover, shiftPin, newChatIcon, pinnedDetails, sessionProjectDrop, tabTypography, inbox, sidebarSpacing, projectIconColor, projectTypography, chatAgeTypography }) {
  return jsxs('section', {
    className: 'h-full overflow-auto p-4',
    'aria-label': 'HDES settings',
    children: [
      jsxs('header', { children: [
        jsx('h2', { className: 'text-lg font-medium', children: PLUGIN_NAME }),
        jsxs('dl', {
          'aria-label': 'Plugin version and build',
          style: { display: 'grid', gridTemplateColumns: 'max-content minmax(0, 1fr)',
            gap: '4px 12px', marginTop: '8px', fontSize: '12px',
            color: 'var(--ui-text-secondary)' },
          children: [
            jsx('dt', { children: 'Version' }),
            jsx('dd', { style: { margin: 0 }, children: PLUGIN_VERSION }),
            jsx('dt', { children: 'Build' }),
            jsx('dd', { style: { margin: 0, overflowWrap: 'anywhere', fontFamily: 'monospace' },
              children: PLUGIN_BUILD }),
          ],
        }),
      ] }),
      jsxs('div', { className: 'mt-4 flex flex-col gap-4',
        style: { display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '16px' }, children: [
        jsx(SettingsGroup, { id: 'hdes-general', title: 'General', children:
          hint('No settings for this area yet.') }),
        jsxs(SettingsGroup, { id: 'hdes-left-sidebar', title: 'Left Sidebar', children: [
          jsx(NavigationSettings, { navigation }),
          jsx(NavigationTypographySettings, { navigationTypography }), jsx(HoverSettings, { hover }),
        ] }),
        jsxs(SettingsGroup, { id: 'hdes-chats-sidebar', title: 'Chats Sidebar', children: [
          jsx(InboxSettings, { inbox }),
          jsx(SidebarSpacingSettings, { sidebarSpacing }),
          jsx(ChatAgeTypographySettings, { chatAgeTypography }),
          jsx(ProjectIconColorSettings, { projectIconColor }),
          jsx(ProjectTypographySettings, { projectTypography }),
          jsx(SessionGestureSettings, { shiftPin }), jsx(ChatNewIconSettings, { newChatIcon }),
          jsx(PinnedChatDetailsSettings, { pinnedDetails }),
          jsx(SessionProjectDropSettings, { sessionProjectDrop }),
        ] }),
        jsxs(SettingsGroup, { id: 'hdes-chat', title: 'Chat', children: [
          jsx(TabTypographySettings, { tabTypography }),
          hint('Chat tab pin shortcuts are configured in Chats Sidebar. Individual messages are unaffected.'),
        ] }),
        jsx(SettingsGroup, { id: 'hdes-right-sidebar', title: 'Right Sidebar', children:
          hint('No settings for this area yet.') }),
      ] }),
    ],
  });
}