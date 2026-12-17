import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createSidebarSpacing, parseSidebarSpacing, SIDEBAR_PADDING_KEY, PROJECT_INDENT_KEY } from '../src/features/sidebar-spacing.js';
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
  assert.deepEqual(model.getSnapshot(), { padding: null, indent: null });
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
  assert.deepEqual(model.getSnapshot(), { padding: null, indent: 6 });
  assert.doesNotMatch(f.styles[0].textContent, /gutter/);
  model.dispose(); model.dispose(); model.mount(f.document);
  assert.equal(f.styles.length, 0);
  assert.equal(model.set('indent', 0), false);
  const failed = createSidebarSpacing({ storage: { ...f.storage, set() {} } });
  assert.equal(failed.set('indent', 10), false);
  assert.equal(failed.getSnapshot().indent, 6);
  assert.match(failed.getErrors().indent, /could not be saved/);
  const corrupt = createSidebarSpacing({ storage: fixture({ [SIDEBAR_PADDING_KEY]: 'bad', [PROJECT_INDENT_KEY]: 3 }).storage });
  assert.deepEqual(corrupt.getSnapshot(), { padding: null, indent: 3 });
});

const host = process.env.HERMES_SOURCE_ROOT;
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
