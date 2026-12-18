import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { chromium } from './chromium.mjs';
import { createProjectTypography, parseProjectFontColor,
  PROJECT_FONT_SIZE_KEY, PROJECT_FONT_WEIGHT_KEY, PROJECT_FONT_COLOR_KEY,
} from '../src/features/project-typography.js';

const keys = { size: PROJECT_FONT_SIZE_KEY, weight: PROJECT_FONT_WEIGHT_KEY, color: PROJECT_FONT_COLOR_KEY };
function fixture(saved = {}) {
  const data = new Map(Object.entries(saved));
  const storage = {
    get: (key, fallback) => data.has(key) ? data.get(key) : fallback,
    set: (key, value) => data.set(key, value),
  };
  return { data, storage, model: createProjectTypography({ storage }) };
}

test('missing preferences retain native typography without writing old storage', () => {
  const f = fixture({ unrelated: 42 });
  assert.deepEqual(f.model.getSnapshot(), { size: null, weight: null, color: null });
  assert.deepEqual([...f.data], [['unrelated', 42]]);
  assert.deepEqual(f.model.getErrors(), { size: '', weight: '', color: '' });
});

test('size, weight and color persist and reset independently across reload', () => {
  const f = fixture();
  const values = { size: '12,5', weight: '600', color: '#AbCdEf' };
  for (const [field, value] of Object.entries(values)) assert.equal(f.model.set(field, value), true);
  assert.deepEqual(f.model.getSnapshot(), { size: 12.5, weight: 600, color: '#abcdef' });
  assert.deepEqual(createProjectTypography(f).getSnapshot(), f.model.getSnapshot());
  for (const field of Object.keys(keys)) {
    const previous = f.model.getSnapshot();
    assert.equal(f.model.set(field, null), true);
    assert.deepEqual(f.model.getSnapshot(), { ...previous, [field]: null });
    assert.equal(f.data.get(keys[field]), null);
    assert.deepEqual(createProjectTypography(f).getSnapshot(), f.model.getSnapshot());
  }
});

test('validation uses existing numeric limits and six-digit hex colors', () => {
  const f = fixture();
  for (const value of [8, 20, '10.5']) assert.equal(f.model.set('size', value), true);
  for (const value of [100, 900, '500']) assert.equal(f.model.set('weight', value), true);
  for (const [field, values] of Object.entries({
    size: [7.9, 20.1, -1, NaN, Infinity, '12px', '1e1', true, {}, undefined],
    weight: [99, 1000, 550, 'bold', '600.5', true, undefined],
    color: ['red', '#abc', '#12345678', 'rgb(1,2,3)', '#ffffff; color:red', true, {}, undefined],
  })) {
    const before = f.model.getSnapshot()[field];
    for (const value of values) {
      assert.equal(f.model.set(field, value), false);
      assert.equal(f.model.getSnapshot()[field], before);
    }
    assert.ok(f.model.getErrors()[field]);
  }
  assert.equal(parseProjectFontColor(' #ABCDEF '), '#abcdef');
  assert.equal(parseProjectFontColor(''), null);
  assert.equal(parseProjectFontColor(null), null);
});

test('corrupt values fall back per field without rewriting saved preferences', () => {
  for (const field of Object.keys(keys)) {
    const saved = { [keys.size]: 13, [keys.weight]: 600, [keys.color]: '#abcdef', [keys[field]]: 'invalid' };
    const f = fixture(saved);
    assert.deepEqual(f.model.getSnapshot(), { size: 13, weight: 600, color: '#abcdef', [field]: null });
    assert.deepEqual(Object.fromEntries(f.data), saved);
    assert.match(f.model.getErrors()[field], /Hermes default is active/);
  }
});

test('failed reads and swallowed writes keep defaults and expose field-specific errors', () => {
  const model = createProjectTypography({ storage: { get() { throw new Error('offline'); } } });
  assert.deepEqual(model.getSnapshot(), { size: null, weight: null, color: null });
  const f = fixture();
  const failing = createProjectTypography({ storage: { ...f.storage, set() {} } });
  assert.equal(failing.set('color', '#abcdef'), false);
  assert.match(failing.getErrors().color, /could not be saved/);
  assert.equal(failing.getErrors().size, '');
  assert.equal(failing.getSnapshot().color, null);
});

test('field errors stay independent and disposal stops writes and notifications', () => {
  const f = fixture();
  let notifications = 0;
  const unsubscribe = f.model.subscribe(() => notifications++);
  assert.equal(f.model.set('size', 'invalid'), false);
  assert.equal(f.model.set('weight', 700), true);
  assert.ok(f.model.getErrors().size);
  assert.equal(f.model.getErrors().weight, '');
  assert.equal(notifications, 2);
  unsubscribe();
  f.model.dispose(); f.model.dispose();
  assert.equal(f.model.set('color', '#abcdef'), false);
  assert.equal(f.data.has(keys.color), false);
  assert.equal(notifications, 2);
});

const host = process.env.HERMES_SOURCE_ROOT;
test('native project labels preserve themes, states, truncation and unrelated typography', { skip: !host }, async () => {
  const desktop = `${host}/apps/desktop/src`;
  const css = (await Promise.all(['raw', 'color', 'type', 'space', 'shape', 'motion', 'bridge', 'sidebar']
    .map(name => readFile(`${desktop}/app/redesign/tokens/${name}.css`, 'utf8')))).join('\n')
    + await readFile(`${desktop}/app/chat/sidebar/portal/portal-sidebar.css`, 'utf8');
  const bundle = await build({ stdin: { contents: `import {createProjectTypography} from './src/features/project-typography.js'; window.createProjectTypography=createProjectTypography;`,
    resolveDir: new URL('../', import.meta.url).pathname }, bundle: true, write: false, format: 'iife' });
  const browser = await chromium();
  const evaluate = expression => browser.evaluate(expression.includes('await wait()')
    ? `(async()=>{${expression}})()` : expression);
  try {
    const frame = (await browser.call('Page.getFrameTree')).frameTree.frame.id;
    await browser.call('Page.setDocumentContent', { frameId: frame, html: `<html data-shell="portal" data-hermes-desktop-host="electron"><head><style>button {font:inherit} :root {--ui-base:#202020;--ui-bg-chrome:#ffffff;--ui-bg-elevated:#ffffff;--ui-text-primary:#202020} :root.dark {--ui-base:#f2f2f2;--ui-bg-chrome:#0d0d1e;--ui-bg-elevated:#0d0d1e;--ui-text-primary:#f2f2f2} ${css} * {transition:none !important;animation:none !important}</style></head><body>
      <aside class="portal-sidebar" style="width:280px;height:auto"><div class="portal-project-group" data-open="true"><div class="portal-project-item" id="item">
      <button class="portal-project-row" id="row" aria-expanded="true"><span class="portal-project-icon" id="icon" style="color:#123456">F</span>
      <span class="portal-project-name" id="name">A very long project name with many words that must remain truncated</span><span class="portal-project-count" id="count">99</span><svg class="portal-project-chevron" id="chevron"></svg></button>
      <button class="portal-row-action" id="action">...</button></div></div><span class="portal-session-title" id="chat">Chat title</span><span class="portal-agent-name" id="agent">Agent</span></aside>
      <div class="portal-project-row"><span class="portal-project-name" id="outside">Outside sidebar</span></div>
      <input class="portal-project-rename-input" id="rename" value="Rename project"></body></html>` });
    await evaluate(bundle.outputFiles[0].text + `
      window.data=new Map();window.storage={get:(k,f)=>data.has(k)?data.get(k):f,set:(k,v)=>data.set(k,v)};
      window.model=createProjectTypography({storage});model.mount(document);model.mount(document);
      window.font=id=>{const s=getComputedStyle(document.getElementById(id));return [s.fontSize,s.fontWeight,s.color,s.lineHeight,s.fontFamily]};
      window.others=()=>['icon','count','chevron','action','chat','agent','outside','rename','row'].map(font);
      window.geometry=()=>{const r=document.getElementById('row').getBoundingClientRect();return [r.width,r.height]};
      window.wait=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));`);
    for (const dark of [true, false]) {
      for (const width of [280, 380]) {
        for (const mode of ['', 'slim', 'rows']) {
          await evaluate(`document.documentElement.classList.toggle('dark',${dark});
            document.querySelector('aside').style.width='${width}px';
            ${mode ? `document.documentElement.dataset.portalSidebar='${mode}'` : `document.documentElement.removeAttribute('data-portal-sidebar')`};
            model.set('size',null);model.set('weight',null);model.set('color',null);await wait();`);
          const baseline = await evaluate(`({name:font('name'),others:others(),geometry:geometry()})`);
          assert.equal(await evaluate(`document.querySelectorAll('[data-hdes="project-typography"]').length`), 1);
          assert.equal(await evaluate(`document.querySelector('[data-hdes="project-typography"]').textContent`), '');
          for (const [field, value, index, expected] of [['size', 20, 0, '20px'], ['weight', 900, 1, '900'], ['color', '#ff8800', 2, 'rgb(255, 136, 0)']]) {
            await evaluate(`model.set('${field}',${JSON.stringify(value)});await wait()`);
            const expectedFont = [...baseline.name]; expectedFont[index] = expected;
            // Unitless native line height follows the explicitly selected font size.
            const actual = await evaluate(`font('name')`);
            assert.deepEqual(actual.slice(0, 3), expectedFont.slice(0, 3));
            assert.equal(actual[4], baseline.name[4]);
            assert.deepEqual(await evaluate(`others()`), baseline.others);
            await evaluate(`model.set('${field}',null);await wait()`);
            assert.deepEqual(await evaluate(`font('name')`), baseline.name);
          }
          await evaluate(`model.set('size',20);model.set('weight',900);model.set('color','#ff8800');await wait()`);
          assert.deepEqual(await evaluate(`font('name').slice(0,3)`), ['20px', '900', 'rgb(255, 136, 0)']);
          assert.equal((await evaluate(`font('name')`))[3], 'normal');
          assert.equal(await evaluate(`(()=>{const e=document.getElementById('name'),r=document.getElementById('row').getBoundingClientRect(),n=e.getBoundingClientRect(),s=getComputedStyle(e);return e.scrollWidth>e.clientWidth&&s.textOverflow==='ellipsis'&&s.whiteSpace==='nowrap'&&n.top>=r.top&&n.bottom<=r.bottom})()`), true);
          if (process.env.PROJECT_TYPOGRAPHY_SCREENSHOTS && width === 280 && !mode) {
            const screenshot = await browser.call('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: 400, height: 200, scale: 1 } });
            await writeFile(`${process.env.PROJECT_TYPOGRAPHY_SCREENSHOTS}/project-${dark ? 'dark' : 'light'}.png`, Buffer.from(screenshot.data, 'base64'));
          }
          for (const state of ['hover', 'active', 'focus-visible']) {
            const { root } = await browser.call('DOM.getDocument');
            const { nodeId } = await browser.call('DOM.querySelector', { nodeId: root.nodeId, selector: state === 'hover' ? '#item' : '#row' });
            await browser.call('CSS.enable');
            await browser.call('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [state] });
            const styled = await evaluate(`({name:font('name'),others:others(),background:getComputedStyle(document.getElementById('row')).backgroundColor,outline:getComputedStyle(document.getElementById('row')).outlineStyle})`);
            await evaluate(`model.set('size',null);model.set('weight',null);model.set('color',null);await wait()`);
            assert.deepEqual(await evaluate(`others()`), styled.others);
            assert.equal(await evaluate(`getComputedStyle(document.getElementById('row')).backgroundColor`), styled.background);
            assert.equal(await evaluate(`getComputedStyle(document.getElementById('row')).outlineStyle`), styled.outline);
            if (state !== 'active') assert.notEqual(styled.background, 'rgba(0, 0, 0, 0)');
            await evaluate(`model.set('size',20);model.set('weight',900);model.set('color','#ff8800');await wait()`);
            assert.deepEqual(await evaluate(`font('name')`), styled.name);
            await browser.call('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });
          }
          await evaluate(`document.getElementById('item').dataset.state='open';document.getElementById('row').setAttribute('aria-selected','true');document.getElementById('row').dataset.working='true';await wait()`);
          assert.deepEqual(await evaluate(`font('name').slice(0,3)`), ['20px', '900', 'rgb(255, 136, 0)']);
          assert.notEqual(await evaluate(`getComputedStyle(document.getElementById('row')).backgroundColor`), 'rgba(0, 0, 0, 0)');
          await evaluate(`document.getElementById('item').removeAttribute('data-state');document.getElementById('row').removeAttribute('aria-selected');document.getElementById('row').removeAttribute('data-working');
            document.getElementById('name').outerHTML='<span class="portal-project-name" id="name" data-truncated="true">Replacement long project name that still takes the saved preferences</span>';await wait()`);
          assert.deepEqual(await evaluate(`font('name').slice(0,3)`), ['20px', '900', 'rgb(255, 136, 0)']);
          assert.deepEqual(await evaluate(`others()`), baseline.others);
          await evaluate(`model.dispose();model.dispose();model.mount(document);window.model=createProjectTypography({storage});model.mount(document)`);
          assert.deepEqual(await evaluate(`font('name').slice(0,3)`), ['20px', '900', 'rgb(255, 136, 0)']);
          await evaluate(`model.set('size',null);model.set('weight',null);model.set('color',null);await wait()`);
          assert.deepEqual(await evaluate(`font('name')`), baseline.name);
          assert.deepEqual(await evaluate(`geometry()`), baseline.geometry);
          await evaluate(`document.documentElement.style.setProperty('--portal-type-ui-size','16px');await wait()`);
          assert.equal((await evaluate(`font('name')`))[0], '16px');
          await evaluate(`document.documentElement.style.removeProperty('--portal-type-ui-size');await wait()`);
        }
      }
    }
    await evaluate(`window.toggles=0;document.getElementById('row').onclick=()=>{window.toggles++;};document.getElementById('row').click();model.dispose();model.mount(document);`);
    assert.equal(await evaluate(`window.toggles`), 1);
    assert.equal(await evaluate(`document.querySelectorAll('[data-hdes="project-typography"]').length`), 0);
  } finally { browser.close(); }
});
