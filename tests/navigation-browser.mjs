import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

// Run against the isolated fixture URL, never against a user's Desktop window.
const url = process.argv[2];
if (!url || !/^http:\/\/127\.0\.0\.1:\d+\/?$/.test(url)) {
  throw new Error('Provide the isolated fixture URL: node tests/navigation-browser.mjs http://127.0.0.1:<port>');
}
function run(...args) {
  const result = spawnSync('agent-browser', ['--session', 'hdes-navigation-tests', ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  return result.stdout;
}
function evaluate(code) { return run('eval', `(() => { ${code} })()`); }
run('open', url);
run('wait', '--fn', 'window.ready === true');
evaluate(`localStorage.clear();`);
run('open', url);
run('wait', '--fn', 'window.ready === true');
evaluate(`if(document.querySelector('nav').getBoundingClientRect().width !== 80) throw Error('Native baseline');`);
run('find', 'label', 'Horizontal padding per side (px)', 'fill', '4');
// Exact names: substring matches also hit "Apply hover settings" and the tab typography buttons.
run('find', 'role', 'button', 'click', '--name', 'Apply', '--exact');
console.log(evaluate(`
  const nav=document.querySelector('nav');
  const glyphs=[...document.querySelectorAll('.portal-nav-row-icon')];
  const beforeY=glyphs.map(el=>el.getBoundingClientRect().y);
  if(nav.getBoundingClientRect().width!==48) throw Error('Custom width');
  for(const icon of glyphs) if(icon.getBoundingClientRect().x!==14 || icon.getBoundingClientRect().width!==20) throw Error('Icon alignment');
  if(localStorage.getItem('hermes.plugin.hdes.navigation-icon-spacing.v1')!=='4') throw Error('Persistence');
  nav.dataset.collapsed='false'; nav.style.width='200px'; nav.style.setProperty('--nav-p','1');
  document.documentElement.style.setProperty('--portal-rail-width','200px');
  if(nav.getBoundingClientRect().width!==200) throw Error('Expanded navigation changed');
  nav.dataset.collapsed='true'; nav.style.width='80px'; nav.style.setProperty('--nav-p','0');
  document.documentElement.style.setProperty('--portal-rail-width','80px');
  nav.dataset.dragging='true';
  if(nav.getBoundingClientRect().width!==80) throw Error('Drag geometry changed');
  delete nav.dataset.dragging;
  document.documentElement.style.setProperty('--window-native-start','80px');
  if(nav.getBoundingClientRect().width!==80) throw Error('Native chrome clearance');
  document.documentElement.style.setProperty('--window-native-start','0px');
  document.documentElement.dataset.shell='classic';
  if(nav.getBoundingClientRect().width!==80) throw Error('Classic changed');
  document.documentElement.dataset.shell='portal';
  const count=document.createElement('span'); count.className='portal-nav-row-count'; count.textContent='12';
  glyphs[0].parentElement.appendChild(count);
  if(glyphs[0].getBoundingClientRect().x!==14) throw Error('Unread count moves icon');
  if(glyphs.some((el,i)=>el.getBoundingClientRect().y!==beforeY[i])) throw Error('Vertical spacing changed');
  window.cleanups.forEach(fn=>fn());
  if(document.querySelector('[data-hdes="navigation-spacing"]')) throw Error('Style leaked on disable');
  if(nav.getBoundingClientRect().width!==80) throw Error('Native width not restored');
  return 'PASS: alignment, vertical geometry, expanded, dragging, native chrome, classic, unread count, cleanup';
`));
run('open', url);
run('wait', '--fn', 'window.ready === true');
console.log(evaluate(`if(document.querySelector('nav').getBoundingClientRect().width!==48) throw Error('Reload did not restore saved spacing'); return 'PASS: reload';`));
run('find', 'role', 'button', 'click', '--name', 'Reset navigation spacing to Hermes default', '--exact');
console.log(evaluate(`if(document.querySelector('nav').getBoundingClientRect().width!==80) throw Error('Reset'); return 'PASS: reset';`));
run('close');
