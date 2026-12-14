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
  .replace('<script type="module"', `<style>${css.slice(start, end)}</style>\n<script type="module"`);
await writeFile(resolve(out, 'index.html'), html);
await writeFile(resolve(out, 'sdk.js'), "export const Button='button'; export const Input='input';\n");
await writeFile(resolve(out, 'entry.js'), `
import { createRoot } from 'react-dom/client';
import plugin from ${JSON.stringify(resolve(repo, 'dist/hdep/plugin.js'))};
window.pages=[]; window.cleanups=[];
window.ctx={
  registerSettingsPage(page){window.pages.push(page);},
  onDispose(fn){window.cleanups.push(fn);},
  storage:{
    get(key,fallback){const raw=localStorage.getItem('hermes.plugin.hdep.'+key);return raw===null?fallback:JSON.parse(raw);},
    set(key,value){localStorage.setItem('hermes.plugin.hdep.'+key,JSON.stringify(value));}
  }
};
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
    '@hermes/plugin-sdk': resolve(out, 'sdk.js'),
  },
});
console.log(`Prepared isolated navigation fixture at ${out}`);
