import { jsx, jsxs } from 'react/jsx-runtime';
import { useSyncExternalStore } from 'react';
import { Switch } from '@hermes/plugin-sdk';

export function PinnedChatDetailsSettings({ pinnedDetails }) {
  const agent = useSyncExternalStore(pinnedDetails.subscribe, pinnedDetails.getAgent);
  const machine = useSyncExternalStore(pinnedDetails.subscribe, pinnedDetails.getMachine);
  const logo = useSyncExternalStore(pinnedDetails.subscribe, pinnedDetails.getLogo);
  const error = useSyncExternalStore(pinnedDetails.subscribe, pinnedDetails.getError);
  return jsxs('section', {
    style: { display: 'flex', flexDirection: 'column', gap: '12px' },
    children: [
      jsx('h3', { className: 'text-base font-medium', children: 'Pinned chat details' }),
      jsxs('label', { style: { display: 'flex', alignItems: 'center', gap: '8px' }, children: [
        jsx(Switch, { checked: agent, onCheckedChange: (value) => pinnedDetails.setAgent(value),
          'aria-label': 'Show agent on pinned chats' }), 'Show agent on pinned chats',
      ] }),
      jsxs('label', { style: { display: 'flex', alignItems: 'center', gap: '8px' }, children: [
        jsx(Switch, { checked: machine, onCheckedChange: (value) => pinnedDetails.setMachine(value),
          'aria-label': 'Show machine on pinned chats' }), 'Show machine on pinned chats',
      ] }),
      jsx('p', { className: 'text-sm', style: { color: 'var(--ui-text-secondary)' },
        children: 'Control the details after pinned chat titles independently. Machine names appear only when supplied by Hermes. Titles, timestamps and chat actions stay unchanged.' }),
      jsxs('label', { style: { display: 'flex', alignItems: 'center', gap: '8px' }, children: [
        jsx(Switch, { checked: logo, onCheckedChange: (value) => pinnedDetails.setLogo(value),
          'aria-label': 'Show agent logo instead of name' }), 'Show agent logo instead of name',
      ] }),
      jsx('p', { className: 'text-sm', style: { color: 'var(--ui-text-secondary)' },
        children: 'Uses the matching agent artwork from the Chats Sidebar, even when Show agent on pinned chats is off. If the matching artwork is unavailable or ambiguous, the name remains visible.' }),
      error ? jsx('p', { role: 'alert', children: error }) : null,
    ],
  });
}
