import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const [host, output] = process.argv.slice(2);
if (!host || !output) throw new Error('Usage: node scripts/prepare-navigation-fixture.mjs <Hermes source root> <scratch output directory>');
const repo = fileURLToPath(new URL('../', import.meta.url));
const out = resolve(output);
const desktop = resolve(host, 'apps/desktop');
const require = createRequire(resolve(desktop, 'package.json'));
await mkdir(out, { recursive: true });
const css = await readFile(resolve(desktop, 'src/app/redesign/portal-shell.css'), 'utf8');
const start = css.indexOf('/* ── Rails');
const end = css.indexOf('@supports not selector(::-webkit-scrollbar)', start);
if (start < 0 || end < 0) throw new Error('Unsupported host CSS: rail geometry section not found');
const html = (await readFile(resolve(repo, 'tests/navigation-layout.html'), 'utf8'))
  .replace('<script type="module"', `<style>${css.slice(start, end)}\n${await readFile(resolve(desktop, 'src/components/ui/agent-orb.css'), 'utf8')}</style>\n<script type="module"`);
await writeFile(resolve(out, 'index.html'), html);
// Host tab strip and single-tab pill CSS with its tokens; loaded only by tab tests so rail geometry stays as-is.
const section = (marker) => {
  const from = css.indexOf(marker);
  const to = css.indexOf('\n/* ── ', from + marker.length);
  if (from < 0 || to < 0) throw new Error(`Unsupported host CSS: ${marker} section not found`);
  return css.slice(from, to);
};
const tokens = await Promise.all(['raw', 'color', 'type', 'space', 'shape', 'motion', 'bridge']
  .map((name) => readFile(resolve(desktop, `src/app/redesign/tokens/${name}.css`), 'utf8')));
await writeFile(resolve(out, 'host-tabs.css'), [...tokens.map((text) => text.replace(/@font-face\s*\{[^}]*\}/g, '')),
  section('/* ── Zone tab strips'), section('/* ── Chat bar and floating chat chrome')].join('\n'));
await writeFile(resolve(out, 'host-sidebar.css'), [...tokens,
  await readFile(resolve(desktop, 'src/app/redesign/tokens/sidebar.css'), 'utf8'),
  await readFile(resolve(desktop, 'src/app/chat/sidebar/portal/portal-sidebar.css'), 'utf8')].join('\n'));
await writeFile(resolve(out, 'sdk.js'), "import {createElement} from 'react'; import {QueryClient} from '@tanstack/query-core'; export const queryClient=new QueryClient(); export const useValue=a=>a?.get(); export const host={state:{},agents:async()=>window.testAgentRoster??{agents:[]},notify:(notice)=>{(window.notices??=[]).push(notice);return String(window.notices.length);}}; export const Button='button'; export const Input='input'; import {Select as S} from 'radix-ui'; export const Select=S.Root, SelectTrigger=S.Trigger, SelectValue=S.Value; export const SelectContent=props=>createElement(S.Portal,null,createElement(S.Content,{...props,position:'popper'},createElement(S.Viewport,null,props.children))); export const SelectItem=({children,...props})=>createElement(S.Item,props,createElement(S.ItemText,null,children)); export const Switch=({onCheckedChange,...props})=>createElement('input',{...props,type:'checkbox',onChange:e=>onCheckedChange(e.target.checked)});\n");
await writeFile(resolve(out, 'entry.js'), `
import { createRoot } from 'react-dom/client';
import { createElement } from 'react';
import { ContextMenu } from 'radix-ui';
import { WindowedRows } from ${JSON.stringify(resolve(desktop, 'src/app/chat/sidebar/windowed-rows.tsx'))};
import plugin from ${JSON.stringify(resolve(repo, 'hdes/plugin.js'))};
window.mountWindowedSidebar = (container) => {
  const root = createRoot(container);
  const keys = Array.from({length: 200}, (_, i) => 'windowed-' + i);
  root.render(createElement('aside', { className: 'portal-sidebar', style: {width: '280px'} },
    createElement('div', { id: 'windowed-scroller', style: {height: '240px', overflow: 'auto'} },
      createElement('div', { className: 'portal-agent-sessions' },
        createElement('div', { className: 'portal-session-list' },
          createElement(WindowedRows, { keys, renderRow: (index) =>
            createElement('div', { className: 'portal-session-item', 'data-session-key': keys[index] },
              createElement('div', { className: 'portal-session-row' },
                createElement('button', { className: 'portal-session-open', onClick: () => {window.windowedClicked=index;} },
                  createElement('span', { className: 'portal-session-title' }, keys[index] + ' Long chat title for truncation')))) }))))));
  return () => root.unmount();
};
window.mountNativeTab = (container, onPin) => {
  const root = createRoot(container);
  root.render(createElement(ContextMenu.Root, null,
    createElement(ContextMenu.Trigger, { asChild: true },
      createElement('div', { 'data-slot': 'pane-tab', 'data-tree-tab': 'session-tile:radix' },
        createElement('span', { 'data-slot': 'pane-tab-label' }, 'Native tab'))),
    createElement(ContextMenu.Portal, null,
      createElement(ContextMenu.Content, null,
        createElement(ContextMenu.Item, { onSelect: onPin },
          createElement('i', { className: 'codicon codicon-pin' }), 'Pin')))));
  return () => root.unmount();
};
// Mirrors the host portal sidebar contract (simplified-session-list.tsx, portal-agent-projects.tsx,
// session-actions-menu.tsx): owner-qualified row keys, project items and the native Move to project submenu.
window.mountNativeProjectSidebar = (container, initial, onMove) => {
  const root = createRoot(container);
  let state = structuredClone(initial);
  const h = createElement;
  const row = (agent, session) => h(ContextMenu.Root, { key: session.key },
    h(ContextMenu.Trigger, { asChild: true },
      h('div', { className: 'portal-session-item', 'data-session-key': session.key,
        'data-actions': session.ambiguous ? undefined : '' },
        h('div', { className: 'portal-session-row', 'data-provisional': session.provisional ? 'true' : undefined,
          onPointerDown: () => { window.nativeRowPresses = (window.nativeRowPresses ?? 0) + 1; } },
          h('button', { className: 'portal-session-open', type: 'button' },
            h('span', { className: 'portal-session-title', 'data-slot': 'session-title' }, session.title))),
        h('button', { className: 'portal-row-action', type: 'button', 'aria-label': 'Session actions' }, '...'))),
    h(ContextMenu.Portal, null,
      h(ContextMenu.Content, { 'data-slot': 'context-menu-content' },
        h(ContextMenu.Item, { 'data-slot': 'context-menu-item' }, h('i', { className: 'codicon codicon-pin' }), 'Pin'),
        h(ContextMenu.Sub, null,
          h(ContextMenu.SubTrigger, { 'data-slot': 'context-menu-sub-trigger', disabled: Boolean(state.moveDisabled) },
            h('i', { className: 'codicon codicon-folder' }), h('span', null, 'Move to project')),
          h(ContextMenu.Portal, null,
            h(ContextMenu.SubContent, { 'data-slot': 'context-menu-sub-content' },
              h('div', { className: 'portal-project-submenu-heading' }, agent.profile + ' projects'),
              ...agent.projects.filter((project) => !project.hiddenFromMenu).map((project) =>
                h(ContextMenu.Item, { key: project.id, 'data-slot': 'context-menu-item', onSelect: () => {
                  if (session.project === project.id) return;
                  onMove({ sessionKey: session.key, projectId: project.id });
                  state = structuredClone(state);
                  const moved = state.agents.flatMap((item) => item.sessions).find((item) => item.key === session.key);
                  if (moved) moved.project = project.id;
                  render();
                } },
                h('i', { className: 'codicon codicon-' + (project.icon || 'folder') }),
                h('span', { className: 'truncate' }, project.name),
                session.project === project.id ? h('i', { className: 'codicon codicon-check ml-auto' }) : null))))))));
  const render = () => root.render(h('aside', { className: 'portal-sidebar' },
    h('section', { 'data-slot': 'pinned-section' }, ...state.pinned.map((session) =>
      row(state.agents.find((agent) => agent.profile === session.agent), session))),
    ...state.agents.map((agent) => h('div', { key: agent.profile, 'data-slot': 'agent-group', role: 'group',
      'aria-label': agent.label + ' · ' + agent.gateway },
      h('div', { 'data-slot': 'agent-heading' }, agent.label),
      h('div', { className: 'portal-agent-projects', 'data-slot': 'portal-agent-projects' },
        ...agent.projects.map((project) => h('div', { key: project.id, className: 'portal-project-group',
          'data-slot': 'portal-project-group', 'data-open': 'true' },
          h('div', { className: 'portal-project-item', 'data-slot': 'portal-project-item', draggable: true,
            style: { display: 'block', minHeight: '28px' } },
            h('button', { className: 'portal-project-row', 'data-slot': 'portal-project-row', type: 'button' },
              h('span', { className: 'portal-project-name' }, project.name))),
          h('div', { className: 'portal-project-chats' },
            ...agent.sessions.filter((session) => session.project === project.id).map((session) => row(agent, session)))))),
      h('div', { className: 'portal-session-list' },
        ...agent.sessions.filter((session) => !session.project).map((session) => row(agent, session)))))));
  render();
  return { unmount: () => root.unmount(), update(next) { state = structuredClone(next); render(); } };
};
window.pages=[]; window.cleanups=[];
window.ctx={
  register(){},
  registerSettingsPage(page){window.pages.push(page);},
  onDispose(fn){window.cleanups.push(fn);},
  storage:{
    get(key,fallback){const raw=localStorage.getItem('hermes.plugin.hdes.'+key);return raw===null?fallback:JSON.parse(raw);},
    set(key,value){localStorage.setItem('hermes.plugin.hdes.'+key,JSON.stringify(value));}
  }
};
const nav=document.querySelector('[data-slot="global-nav"]');
const badge=nav.querySelector('button'); badge.dataset.slot='global-nav-badge';
badge.addEventListener('click',()=>{nav.dataset.collapsed=nav.dataset.collapsed==='true'?'false':'true';nav.style.width=nav.dataset.collapsed==='true'?'80px':'200px';});
plugin.register(window.ctx);
window.navigation=window.pages[0].render().props.navigation;
createRoot(document.getElementById('settings')).render(window.pages[0].render());
window.ready=true;
`);
await build({
  entryPoints: [resolve(out, 'entry.js')], outfile: resolve(out, 'navigation-fixture.js'),
  bundle: true, format: 'esm', platform: 'browser',
  alias: {
    react: require.resolve('react').replace(/index.js$/, ''),
    'react-dom': require.resolve('react-dom').replace(/index.js$/, ''),
    'radix-ui': require.resolve('radix-ui'),
    '@hermes/plugin-sdk': resolve(out, 'sdk.js'),
    '@tanstack/query-core': createRequire(resolve(repo, 'package.json')).resolve('@tanstack/query-core'),
  },
});
console.log(`Prepared isolated navigation fixture at ${out}`);
