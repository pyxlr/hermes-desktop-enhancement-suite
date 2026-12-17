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
await writeFile(resolve(out, 'sdk.js'), "import {createElement} from 'react'; export const host={agents:async()=>window.testAgentRoster??{agents:[]}}; export const Button='button'; export const Input='input'; export const Switch=({onCheckedChange,...props})=>createElement('input',{...props,type:'checkbox',onChange:e=>onCheckedChange(e.target.checked)});\n");
await writeFile(resolve(out, 'entry.js'), `
import { createRoot } from 'react-dom/client';
import { createElement } from 'react';
import { ContextMenu } from 'radix-ui';
import plugin from ${JSON.stringify(resolve(repo, 'hdes/plugin.js'))};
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
window.pages=[]; window.cleanups=[];
window.ctx={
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
  },
});
console.log(`Prepared isolated navigation fixture at ${out}`);
