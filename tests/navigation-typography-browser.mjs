import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from './chromium.mjs';

const directory = process.argv[2];
assert.ok(directory, 'Provide the prepared navigation fixture directory');
const server = createServer(async (request, response) => {
  try {
    const name = request.url === '/' ? 'index.html' : request.url.slice(1);
    assert.match(name, /^[\w.-]+$/);
    response.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : name.endsWith('.css') ? 'text/css' : 'text/html');
    response.end(await readFile(resolve(directory, name)));
  } catch { response.writeHead(404); response.end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium();
const url = `http://127.0.0.1:${server.address().port}/`;
const ready = () => browser.evaluate(`new Promise(resolve => {
  const check = () => window.ready && document.querySelector('#hdes-navigation-typography-help') ? resolve(true) : requestAnimationFrame(check);
  check();
})`);
const enter = async (name, value) => {
  await browser.evaluate(`(() => { const input=[...document.querySelectorAll('label')].find(el=>el.textContent===${JSON.stringify(name)}).querySelector('input'); input.focus(); input.select(); })()`);
  await browser.call('Input.insertText', { text: value });
  await browser.evaluate(`document.querySelector('[aria-label='+CSS.escape(${JSON.stringify('Apply ' + name)})+']').click()`);
  await browser.evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
};
try {
  await browser.navigate(url); await ready();
  await browser.evaluate(`localStorage.clear(); const link=document.createElement('link');link.rel='stylesheet';link.href='host-tabs.css';document.head.prepend(link);`);
  await browser.reload(); await ready();
  await browser.evaluate(`new Promise(resolve=>{const link=document.createElement('link');link.rel='stylesheet';link.href='host-tabs.css';link.onload=resolve;document.head.prepend(link);})`);
  await browser.evaluate(`
    window.model=window.pages[0].render().props.navigationTypography;
    window.nav=document.querySelector('[data-slot="global-nav"]');
    nav.dataset.collapsed='false';nav.dataset.expanded='true';nav.style.width='200px';nav.style.setProperty('--nav-p','1');nav.style.setProperty('--nav-label-opacity','1');nav.style.setProperty('--nav-label-x','0px');
    const count=document.createElement('span');count.className='portal-nav-row-count';count.textContent='12';nav.querySelector('.portal-nav-row').append(count);
    const outside=document.createElement('div');outside.innerHTML='<span class="portal-nav-row-label">Other rail</span><span class="portal-session-title">Chat</span>';document.body.append(outside);
    window.labels=[...nav.querySelectorAll('.portal-nav-row-label')];
    window.untouched=[...nav.querySelectorAll('.portal-nav-row-icon,.portal-nav-row-count,.portal-nav-brand'),...outside.children];
    window.baseline=untouched.map(el=>[getComputedStyle(el).fontSize,getComputedStyle(el).fontWeight]);
    window.native=labels.map(el=>[getComputedStyle(el).fontSize,getComputedStyle(el).fontWeight]);
    window.geometry=[...nav.querySelectorAll('.portal-nav-row')].map(el=>el.getBoundingClientRect().height);
  `);
  await enter('Main sidebar font size (px)', '12,5');
  await enter('Main sidebar font weight', '700');
  assert.equal(await browser.evaluate(`labels.every(el=>getComputedStyle(el).fontSize==='12.5px'&&getComputedStyle(el).fontWeight==='700')`), true);
  assert.equal(await browser.evaluate(`JSON.stringify(untouched.map(el=>[getComputedStyle(el).fontSize,getComputedStyle(el).fontWeight]))===JSON.stringify(baseline)`), true);
  await enter('Main sidebar font weight', '550');
  assert.equal(await browser.evaluate(`document.querySelector('[aria-describedby="hdes-navigation-typography-help hdes-navigation-weight-error"]').getAttribute('aria-invalid')==='true' && labels.every(el=>getComputedStyle(el).fontWeight==='700')`), true);
  await enter('Main sidebar font size (px)', '8');
  assert.equal(await browser.evaluate(`labels.every(el=>getComputedStyle(el).fontSize==='8px')`), true);
  await enter('Main sidebar font size (px)', '20');
  assert.equal(await browser.evaluate(`document.querySelector('#hdes-navigation-weight-error')!==null && document.querySelector('[aria-describedby="hdes-navigation-typography-help"]').getAttribute('aria-invalid')==='false'`), true);
  for (const width of [160, 200]) {
    assert.equal(await browser.evaluate(`nav.style.width='${width}px';labels[0].textContent='Very long navigation label with glyphs Ågj'; labels.every(el=>{const r=el.getBoundingClientRect(),p=el.parentElement.getBoundingClientRect();return r.top>=p.top&&r.bottom<=p.bottom&&r.right<=p.right}) && JSON.stringify([...nav.querySelectorAll('.portal-nav-row')].map(el=>el.getBoundingClientRect().height))===JSON.stringify(geometry)`), true);
  }
  assert.equal(await browser.evaluate(`nav.dataset.collapsed='true';nav.style.width='80px';nav.style.setProperty('--nav-p','0');labels.every(el=>getComputedStyle(el).fontSize==='20px')&&nav.getBoundingClientRect().width===80`), true);
  await browser.evaluate(`nav.dataset.collapsed='false';nav.style.width='200px';nav.style.setProperty('--nav-p','1');`);
  assert.equal(await browser.evaluate(`document.documentElement.dataset.shell='classic';labels.every((el,i)=>getComputedStyle(el).fontSize!=='20px')`), true);
  await browser.evaluate(`document.documentElement.dataset.shell='portal';document.querySelector('[aria-label="Reset Main sidebar font size (px) to Hermes default"]').click()`);
  assert.equal(await browser.evaluate(`labels.every((el,i)=>getComputedStyle(el).fontSize===native[i][0]&&getComputedStyle(el).fontWeight==='700')`), true);
  await browser.reload(); await ready();
  assert.deepEqual(await browser.evaluate('window.pages[0].render().props.navigationTypography.getSnapshot()'), { size: null, weight: 700 });
  await enter('Main sidebar font size (px)', '20');
  await browser.call('Emulation.setDeviceMetricsOverride', { width: 1000, height: 1000, deviceScaleFactor: 1, mobile: false });
  await browser.evaluate(`document.querySelector('#hdes-left-sidebar').scrollIntoView()`);
  assert.equal(await browser.evaluate(`const section=document.querySelector('#hdes-navigation-typography-help').parentElement; [...section.querySelectorAll('form')].every(form=>getComputedStyle(form).display==='flex')`), true);
  const { data } = await browser.call('Page.captureScreenshot');
  const { writeFile } = await import('node:fs/promises');
  await writeFile(resolve(directory, 'settings.png'), Buffer.from(data, 'base64'));
  await browser.call('Emulation.setDeviceMetricsOverride', { width: 360, height: 640, deviceScaleFactor: 1, mobile: false });
  assert.equal(await browser.evaluate(`document.querySelector('#hdes-navigation-typography-help').parentElement.getBoundingClientRect().right<=innerWidth`), true);
  assert.equal(await browser.evaluate(`window.cleanups.forEach(fn=>fn()); !document.querySelector('[data-hdes="navigation-typography"]')`), true);
  await browser.evaluate(`window.cleanups=[];window.pages=[];`);
  await browser.reload(); await ready();
  assert.deepEqual(await browser.evaluate('window.pages[0].render().props.navigationTypography.getSnapshot()'), { size: 20, weight: 700 });
  await browser.evaluate(`document.querySelector('[aria-label="Reset Main sidebar font weight to Hermes default"]').click()`);
  assert.deepEqual(await browser.evaluate('window.pages[0].render().props.navigationTypography.getSnapshot()'), { size: 20, weight: null });
  console.log('PASS: generated artifact forms, decimal input, field errors, independent resets, persisted reload, native Host CSS, label bounds, unchanged icons/counts/brand/other rails/row height, classic fallback and disposal');
} finally { browser.close(); await new Promise(done => server.close(done)); }
