import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createSidebarSpacing, parseSidebarSpacing, SIDEBAR_PADDING_KEY, PROJECT_INDENT_KEY, CHAT_ROW_SPACING_KEY } from '../src/features/sidebar-spacing.js';
import { chromium } from './chromium.mjs';

function fixture(initial = {}) {
  const data = new Map(Object.entries(initial));
  const styles = [];
  const storage = { get: (key, fallback) => data.has(key) ? data.get(key) : fallback, set: (key, value) => data.set(key, value) };
  const document = { createElement: () => ({ setAttribute() {}, remove() { styles.splice(styles.indexOf(this), 1); } }), head: { appendChild: el => styles.push(el) } };
  return { data, styles, storage, document };
}

test('sidebar spacing validates entire decimal input and preserves native defaults', () => {
  for (const [input, expected] of [[null, null], ['', null], [0, 0], ['12,5', 12.5], [' 48 ', 48]]) assert.equal(parseSidebarSpacing(input), expected);
  for (const value of [-1, 49, Infinity, NaN, '1e1', '12px', true, {}, ' ']) assert.throws(() => parseSidebarSpacing(value));
  const f = fixture();
  const model = createSidebarSpacing({ storage: f.storage });
  model.mount(f.document);
  assert.deepEqual(model.getSnapshot(), { padding: null, indent: null, rowSpacing: null });
  assert.equal(f.styles[0].textContent, '');
  assert.equal(f.data.size, 0);
});

test('spacing fields persist independently, reject failed writes and clean up', () => {
  const f = fixture({ [SIDEBAR_PADDING_KEY]: 4, [PROJECT_INDENT_KEY]: 6 });
  const model = createSidebarSpacing({ storage: f.storage });
  model.mount(f.document);
  assert.match(f.styles[0].textContent, /gutter: 4px/);
  assert.equal(model.set('padding', '2,5'), true);
  assert.equal(f.data.get(SIDEBAR_PADDING_KEY), 2.5);
  assert.equal(model.set('indent', 'bad'), false);
  assert.equal(model.getErrors().padding, '');
  assert.match(model.getErrors().indent, /0 and 48/);
  assert.equal(model.set('padding', null), true);
  assert.deepEqual(model.getSnapshot(), { padding: null, indent: 6, rowSpacing: null });
  assert.doesNotMatch(f.styles[0].textContent, /gutter/);
  model.dispose(); model.dispose(); model.mount(f.document);
  assert.equal(f.styles.length, 0);
  assert.equal(model.set('indent', 0), false);
  const failed = createSidebarSpacing({ storage: { ...f.storage, set() {} } });
  assert.equal(failed.set('indent', 10), false);
  assert.equal(failed.getSnapshot().indent, 6);
  assert.match(failed.getErrors().indent, /could not be saved/);
  const corrupt = createSidebarSpacing({ storage: fixture({ [SIDEBAR_PADDING_KEY]: 'bad', [PROJECT_INDENT_KEY]: 3 }).storage });
  assert.deepEqual(corrupt.getSnapshot(), { padding: null, indent: 3, rowSpacing: null });
});

const host = process.env.HERMES_SOURCE_ROOT;
test('chat entry spacing restores, validates, resets independently and rejects failed persistence', () => {
  const f = fixture({ [SIDEBAR_PADDING_KEY]: 4, [PROJECT_INDENT_KEY]: 6 });
  const model = createSidebarSpacing({ storage: f.storage });
  model.mount(f.document);
  assert.equal(model.set('rowSpacing', '12,5'), true);
  assert.equal(f.data.get(CHAT_ROW_SPACING_KEY), 12.5);
  assert.match(f.styles[0].textContent, /padding-block: 6.25px/);
  assert.equal(model.set('rowSpacing', 49), false);
  assert.equal(model.getSnapshot().rowSpacing, 12.5);
  assert.equal(model.getErrors().padding, '');
  assert.equal(model.getErrors().indent, '');
  model.dispose();
  const restored = createSidebarSpacing({ storage: f.storage });
  restored.mount(f.document);
  assert.equal(restored.getSnapshot().rowSpacing, 12.5);
  assert.equal(restored.set('rowSpacing', 0), true);
  assert.match(f.styles[0].textContent, /padding-block: 0px/);
  assert.equal(restored.set('rowSpacing', null), true);
  assert.deepEqual(restored.getSnapshot(), { padding: 4, indent: 6, rowSpacing: null });
  assert.doesNotMatch(f.styles[0].textContent, /padding-block/);
  const failed = createSidebarSpacing({ storage: { ...f.storage, set() {} } });
  assert.equal(failed.set('rowSpacing', 8), false);
  assert.equal(failed.getSnapshot().rowSpacing, null);
  assert.match(failed.getErrors().rowSpacing, /could not be saved/);
  const corrupt = createSidebarSpacing({ storage: fixture({ [CHAT_ROW_SPACING_KEY]: 'bad' }).storage });
  assert.equal(corrupt.getSnapshot().rowSpacing, null);
  assert.match(corrupt.getErrors().rowSpacing, /could not be read/);
});

for (const width of [280, 380]) test(`chat entry spacing preserves native rows and scrolling at ${width}px`, { skip: !host }, async () => {
  const css = (await Promise.all(['app/redesign/tokens/type.css', 'app/redesign/tokens/sidebar.css', 'app/chat/sidebar/portal/portal-sidebar.css'].map(file => readFile(`${host}/apps/desktop/src/${file}`, 'utf8')))).join('\n');
  const source = await readFile(new URL('../src/features/sidebar-spacing.js', import.meta.url), 'utf8');
  const browser = await chromium();
  try {
    const row = (id, selected = false) => `<div class="portal-session-item" data-session-key="${id}"><div class="portal-session-row" ${selected ? 'aria-current="page"' : ''}><button class="portal-session-open" onclick="window.clicked='${id}'"><span class="portal-session-title">${id} A very long chat title repeated to force truncation without wrapping or overlap</span></button></div><button class="portal-row-action" aria-label="Session actions">...</button></div>`;
    await browser.call('Page.setDocumentContent', {
      frameId: (await browser.call('Page.getFrameTree')).frameTree.frame.id,
      html: `<!doctype html><html data-shell="portal"><style>${css}\n*{box-sizing:border-box}button{font:inherit}</style><aside class="portal-sidebar" style="width:${width}px"><div id="scroller" style="height:200px;overflow:auto"><div class="portal-session-list" id="pinned">${row('pinned', true)}${row('second')}</div><div class="portal-agent-sessions"><div class="portal-project-chats"><div class="portal-session-list" id="project">${Array.from({length:30}, (_, i) => row('project-'+i, i === 0)).join('')}</div></div></div></div></aside><div id="outside">Outside</div><div id="classic" class="portal-session-item">Classic unaffected</div></html>`,
    });
    await browser.evaluate(source.replaceAll('export ', '') + `\nwindow.data=new Map();window.makeModel=()=>createSidebarSpacing({storage:{get:(key,fallback)=>data.has(key)?data.get(key):fallback,set:(key,value)=>data.set(key,value)}});window.model=makeModel();model.mount(document);`);
    const geometry = () => browser.evaluate(`(() => {
      const rows = [...document.querySelectorAll('.portal-sidebar .portal-session-row')];
      const r = rows[0].getBoundingClientRect(); const title=rows[0].querySelector('.portal-session-title');
      const actions=document.querySelector('.portal-sidebar .portal-row-action').getBoundingClientRect();
      const gaps = ['pinned','project'].map(id => {const rows=document.getElementById(id).querySelectorAll('.portal-session-row');return rows[1].getBoundingClientRect().top-rows[0].getBoundingClientRect().bottom});
      return {gaps, height:r.height,width:r.width,titleWidth:title.getBoundingClientRect().width,font:getComputedStyle(title).fontSize,overflow:getComputedStyle(title).textOverflow,selected:getComputedStyle(rows[0],'::after').opacity,actionOffset:actions.top+actions.height/2-r.top-r.height/2,classic:document.getElementById('classic').getBoundingClientRect().height,outside:document.getElementById('outside').getBoundingClientRect().height,scroll:document.getElementById('scroller').scrollHeight};
    })()`);
    const baseline = await geometry();
    for (const spacing of [0, 12.5, 48]) {
      await browser.evaluate(`model.set('rowSpacing',${spacing})`);
      const changed = await geometry();
      assert.deepEqual(changed, { ...baseline, gaps: baseline.gaps.map(gap => gap + spacing), scroll: changed.scroll });
      assert.ok(changed.scroll >= baseline.scroll);
      assert.equal(changed.overflow, 'ellipsis');
    }
    await browser.evaluate(`model.dispose();model=makeModel();model.mount(document)`);
    assert.deepEqual((await geometry()).gaps, baseline.gaps.map(gap => gap + 48));
    await browser.evaluate(`document.getElementById('scroller').scrollTop=99999;document.querySelector('#project .portal-session-item:last-child button').click()`);
    assert.equal(await browser.evaluate('window.clicked'), 'project-29');
    assert.equal(await browser.evaluate(`(() => {const el=document.getElementById('scroller');return el.scrollTop>0 && el.scrollTop+el.clientHeight>=el.scrollHeight-1})()`), true);
    await browser.evaluate(`document.getElementById('scroller').scrollTop=0;model.set('rowSpacing',null)`);
    assert.deepEqual(await geometry(), baseline);
    await browser.evaluate(`model.set('rowSpacing',8);model.dispose()`);
    assert.deepEqual(await geometry(), baseline);
  } finally { browser.close(); }
});

for (const width of [280, 380]) test(`sidebar spacing changes native geometry independently at ${width}px`, { skip: !host }, async () => {
  const css = (await Promise.all(['app/redesign/tokens/type.css', 'app/redesign/tokens/sidebar.css', 'app/chat/sidebar/portal/portal-sidebar.css'].map(file => readFile(`${host}/apps/desktop/src/${file}`, 'utf8')))).join('\n');
  const source = await readFile(new URL('../src/features/sidebar-spacing.js', import.meta.url), 'utf8');
  const browser = await chromium();
  try {
    await browser.call('Page.setDocumentContent', {
      frameId: (await browser.call('Page.getFrameTree')).frameTree.frame.id,
      html: `<!doctype html><html data-shell="portal"><style>${css}</style><aside class="portal-sidebar" style="width:${width}px"><div class="portal-sidebar-content"><div class="portal-sidebar-sections"><div class="portal-session-row" id="pinned">Pinned</div><div class="portal-agent-sessions"><div class="portal-project-group"><div class="portal-project-row">Project</div><div class="portal-project-chats"><div class="portal-session-row" id="chat">Project chat</div></div></div></div></div></div></aside><div id="outside">Unrelated</div></html>`,
    });
    await browser.evaluate(source.replaceAll('export ', '') + `\nwindow.data=new Map();window.model=createSidebarSpacing({storage:{get:(key,fallback)=>data.has(key)?data.get(key):fallback,set:(key,value)=>data.set(key,value)}});model.mount(document);`);
    const geometry = () => browser.evaluate(`({padding:getComputedStyle(document.querySelector('.portal-sidebar-content')).paddingLeft,right:getComputedStyle(document.querySelector('.portal-sidebar-content')).paddingRight,indent:getComputedStyle(document.querySelector('.portal-project-chats')).paddingInlineStart,outside:document.getElementById('outside').getBoundingClientRect().width})`);
    const baseline = await geometry();
    await browser.evaluate(`model.set('padding', 2);model.set('indent', 0)`);
    assert.deepEqual(await geometry(), { ...baseline, padding: '2px', right: '2px', indent: '0px' });
    await browser.evaluate(`model.set('padding',null)`);
    assert.deepEqual(await geometry(), { ...baseline, indent: '0px' });
    await browser.evaluate(`model.set('indent',null)`);
    assert.deepEqual(await geometry(), baseline);
    await browser.evaluate(`model.set('padding',8);model.set('indent',4);model.dispose()`);
    assert.deepEqual(await geometry(), baseline);
  } finally { browser.close(); }
});
