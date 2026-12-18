import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from './chromium.mjs';

const directory = process.argv[2];
if (!directory) throw Error('Provide the prepared isolated fixture directory');
const server = createServer(async (request, response) => {
  try {
    const name = request.url === '/' ? 'index.html' : request.url.slice(1);
    if (!/^[\w.-]+$/.test(name)) throw Error('Invalid path');
    response.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : name.endsWith('.css') ? 'text/css' : 'text/html');
    response.end(await readFile(resolve(directory, name)));
  } catch { response.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const browser = await chromium();
const labels = ['Project name font size (px)', 'Project name font weight', 'Project name font color'];
async function ready() {
  await browser.evaluate(`(async()=>{for(let i=0;i<100&&!window.ready;i++)await new Promise(r=>setTimeout(r,20));if(!window.ready)throw Error('Fixture not ready')})()`);
}
async function apply(label, value) {
  await browser.evaluate(`(async()=>{
    const label=${JSON.stringify(label)};
    const input=[...document.querySelectorAll('#settings label')].find(e=>e.firstChild.textContent===label).querySelector('input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(value)});
    input.dispatchEvent(new Event('input',{bubbles:true}));
    await new Promise(r=>requestAnimationFrame(r));
    input.closest('form').requestSubmit();
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  })()`);
}
try {
  await browser.navigate(`http://127.0.0.1:${server.address().port}/`);
  await ready();
  async function mountPreview() { await browser.evaluate(`(async()=>{
    document.documentElement.dataset.shell='portal';
    const link=document.createElement('link');link.rel='stylesheet';link.href='host-sidebar.css';
    await new Promise((ok,fail)=>{link.onload=ok;link.onerror=fail;document.head.append(link)});
    const preview=document.createElement('aside');preview.className='portal-sidebar';preview.id='project-preview';
    preview.style.cssText='width:280px;height:auto';
    preview.innerHTML='<div class="portal-project-item"><button class="portal-project-row" aria-expanded="false"><span class="portal-project-icon">F</span><span id="project-label" class="portal-project-name">A very long project name that must still truncate at maximum size</span><span class="portal-project-count">12</span></button></div><span class="portal-session-title">Unaffected chat title</span>';
    document.body.prepend(preview);
    window.projectFont=()=>{const s=getComputedStyle(document.getElementById('project-label'));return [s.fontSize,s.fontWeight,s.color]};
    window.nativeProjectFont=projectFont();
  })()`); }
  await mountPreview();
  assert.equal(await browser.evaluate(`document.querySelector('[data-hdes="project-typography"]').textContent`), '');
  for (const label of labels) assert.equal(await browser.evaluate(`document.querySelector('button[aria-label=${JSON.stringify('Apply '+label)}]')!==null`), true);
  for (const [label, value, index, expected] of labels.map((label, i) => [label, ['14,5', '700', '#AABBCC'][i], i, ['14.5px', '700', 'rgb(170, 187, 204)'][i]])) {
    await apply(label, value);
    assert.equal((await browser.evaluate(`projectFont()`))[index], expected);
  }
  assert.deepEqual(await browser.evaluate(`['size','weight','color'].map(k=>JSON.parse(localStorage.getItem('hermes.plugin.hdes.project-font-'+k+'.v1')))`), [14.5, 700, '#aabbcc']);
  await apply(labels[1], '550');
  const errors = await browser.evaluate(`(()=>{const forms=[...document.querySelectorAll('#settings form')].filter(f=>f.textContent.startsWith('Project name'));return forms.map(f=>({invalid:f.querySelector('input').getAttribute('aria-invalid'),description:f.querySelector('input').getAttribute('aria-describedby')}))})()`);
  assert.deepEqual(errors.map(e=>e.invalid), ['false', 'true', 'false']);
  assert.equal(errors[1].description, 'hdes-project-typography-help hdes-project-weight-error');
  assert.equal(await browser.evaluate(`JSON.parse(localStorage.getItem('hermes.plugin.hdes.project-font-weight.v1'))`), 700);
  await browser.reload(); await ready();
  await mountPreview();
  assert.deepEqual(await browser.evaluate(`projectFont()`), ['14.5px', '700', 'rgb(170, 187, 204)']);
  assert.deepEqual(await browser.evaluate(`(()=>{return [...document.querySelectorAll('#settings form')].filter(f=>f.textContent.startsWith('Project name')).map(f=>f.querySelector('input').value)})()`), ['14.5','700','#aabbcc']);
  await browser.evaluate(`document.querySelector('[aria-label=${JSON.stringify('Reset '+labels[0]+' to Hermes default')}]').click()`);
  assert.deepEqual(await browser.evaluate(`['size','weight','color'].map(k=>JSON.parse(localStorage.getItem('hermes.plugin.hdes.project-font-'+k+'.v1')))`), [null,700,'#aabbcc']);
  assert.deepEqual((await browser.evaluate(`projectFont()`)).slice(1), ['700', 'rgb(170, 187, 204)']);
  await browser.evaluate(`document.querySelector('#hdes-chats-sidebar').scrollIntoView();document.querySelector('input[aria-describedby="hdes-project-typography-help"]').scrollIntoView({block:'center'})`);
  const screenshot = await browser.call('Page.captureScreenshot', { format: 'png' });
  await writeFile(resolve(directory, 'project-typography-settings.png'), Buffer.from(screenshot.data, 'base64'));
  await browser.evaluate(`window.cleanups.slice().reverse().forEach(cleanup=>cleanup())`);
  assert.equal(await browser.evaluate(`document.querySelector('[data-hdes="project-typography"]')`), null);
  console.log('PASS: actual React settings forms, independent writes, validation/error association, page reload and independent reset.');
} finally {
  browser.close(); server.close();
}
