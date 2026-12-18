import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createProjectIconColor, parseProjectIconColor, PROJECT_ICON_COLOR_KEY } from '../src/features/project-icon-color.js';
import { chromium } from './chromium.mjs';

function fixture(initial) {
  const data = new Map(initial === undefined ? [] : [[PROJECT_ICON_COLOR_KEY, initial]]);
  const styles = [];
  const storage = { get: (key, fallback) => data.has(key) ? data.get(key) : fallback, set: (key, value) => data.set(key, structuredClone(value)) };
  const document = { createElement: () => ({ setAttribute() {}, remove() { styles.splice(styles.indexOf(this), 1); } }), head: { appendChild: el => styles.push(el) } };
  return { storage, document, styles, data };
}

test('project color is opt-in, persisted, validated and independently disposable', () => {
  const f = fixture(); const model = createProjectIconColor({ storage: f.storage });
  model.mount(f.document);
  assert.deepEqual(model.getSnapshot(), { enabled: false, color: null });
  assert.equal(f.styles[0].textContent, ''); assert.equal(f.data.size, 0);
  assert.equal(model.set({ color: '#AbC123' }), true);
  assert.equal(f.styles[0].textContent, '');
  assert.equal(model.set({ enabled: true }), true);
  assert.match(f.styles[0].textContent, /color: #abc123;/);
  assert.doesNotMatch(f.styles[0].textContent, /!important/);
  assert.deepEqual(createProjectIconColor({ storage: f.storage }).getSnapshot(), { enabled: true, color: '#abc123' });
  assert.equal(model.set({ color: 'red; background: url(x)' }), false);
  assert.match(model.getError(), /hex color/);
  assert.equal(model.getSnapshot().color, '#abc123');
  assert.equal(model.set({ enabled: false }), true);
  assert.equal(f.styles[0].textContent, ''); assert.equal(model.getSnapshot().color, '#abc123');
  assert.equal(model.set({ enabled: false, color: null }), true);
  assert.deepEqual(model.getSnapshot(), { enabled: false, color: null });
  model.dispose(); model.dispose(); model.mount(f.document);
  assert.equal(f.styles.length, 0); assert.equal(model.set({ enabled: true }), false);
  for (const color of ['#abc', '#12345678', 'red', {}, undefined]) assert.throws(() => parseProjectIconColor({ enabled: true, color }));
});

test('invalid saved state and swallowed writes cannot apply a color', () => {
  const f = fixture({ enabled: 'true', color: '#ffffff' });
  const model = createProjectIconColor({ storage: f.storage });
  assert.deepEqual(model.getSnapshot(), { enabled: false, color: null });
  assert.match(model.getError(), /could not be read/);
  const failed = createProjectIconColor({ storage: { get: (_key, fallback) => fallback, set() {} } });
  assert.equal(failed.set({ enabled: true, color: '#ffffff' }), false);
  assert.deepEqual(failed.getSnapshot(), { enabled: false, color: null });
  assert.match(failed.getError(), /could not be saved/);
});

test('individual project colors win over fallback across changes and node replacement', async () => {
  const source = await readFile(new URL('../src/features/project-icon-color.js', import.meta.url), 'utf8');
  const browser = await chromium();
  try {
    await browser.call('Page.setDocumentContent', { frameId: (await browser.call('Page.getFrameTree')).frameTree.frame.id,
      html: '<aside class="portal-sidebar"><div class="portal-project-row"><span id="folder" class="portal-project-icon" style="color:#123456"></span><span id="name" style="color:#654321">Project</span></div><span id="chat" style="color:#654321">Chat</span></aside><span id="other" class="portal-project-icon" style="color:#654321"></span>' });
    await browser.evaluate(source.replaceAll('export ', '') + '\nwindow.data=new Map();window.model=createProjectIconColor({storage:{get:(k,f)=>data.has(k)?data.get(k):f,set:(k,v)=>data.set(k,structuredClone(v))}});model.mount(document);');
    const colors = () => browser.evaluate(`['folder','name','chat','other'].map(id=>getComputedStyle(document.getElementById(id)).color)`);
    const baseline = await colors();
    await browser.evaluate(`model.set({color:'#ff8800'});model.set({enabled:true})`);
    assert.deepEqual(await colors(), baseline);
    await browser.evaluate(`document.getElementById('folder').style.color='#00aaff'`);
    assert.equal((await colors())[0], 'rgb(0, 170, 255)');
    await browser.evaluate(`document.getElementById('folder').style.removeProperty('color')`);
    assert.equal((await colors())[0], 'rgb(255, 136, 0)');
    await browser.evaluate(`document.getElementById('folder').outerHTML='<span id="folder" class="portal-project-icon" style="color:#123456"></span>'`);
    assert.deepEqual(await colors(), baseline);
    await browser.evaluate(`model.set({enabled:false})`); assert.deepEqual(await colors(), baseline);
    await browser.evaluate(`model.set({enabled:true});model.dispose()`); assert.deepEqual(await colors(), baseline);
    assert.equal(await browser.evaluate(`document.getElementById('folder').style.color`), 'rgb(18, 52, 86)');
  } finally { browser.close(); }
});
