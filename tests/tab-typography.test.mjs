import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createTabTypography, parseTabFontSize, parseTabFontWeight, tabTypographyCSS,
  TAB_FONT_SIZE_KEY, TAB_FONT_WEIGHT_KEY,
} from '../src/features/tab-typography.js';

function fixture(saved = {}) {
  const data = new Map(Object.entries(saved));
  const styles = [];
  const storage = {
    get: (key, fallback) => data.has(key) ? data.get(key) : fallback,
    set: (key, value) => data.set(key, value),
  };
  const document = {
    createElement: () => ({ setAttribute() {}, remove() { styles.splice(styles.indexOf(this), 1); } }),
    head: { appendChild: (style) => styles.push(style) },
  };
  return { data, storage, document, styles };
}

test('size and weight parsing accepts valid values and default, rejects the rest', () => {
  for (const [input, expected] of [[8, 8], ['12,5', 12.5], [' 20 ', 20], [null, null], ['', null]]) {
    assert.equal(parseTabFontSize(input), expected);
  }
  for (const input of [7.9, 21, -1, NaN, Infinity, '12px', '1e1', {}, true]) {
    assert.throws(() => parseTabFontSize(input), /8 and 20 px/);
  }
  for (const [input, expected] of [[100, 100], ['600', 600], [900, 900], [null, null], ['', null]]) {
    assert.equal(parseTabFontWeight(input), expected);
  }
  for (const input of [0, 50, 450, 1000, '600.5', 'bold', NaN, {}, true]) {
    assert.throws(() => parseTabFontWeight(input), /100 to 900/);
  }
});

test('CSS targets only tab titles and keeps size and weight independent', () => {
  assert.equal(tabTypographyCSS({ size: null, weight: null }), '');
  const size = tabTypographyCSS({ size: 13, weight: null });
  assert.match(size, /font-size: 13px !important/);
  assert.doesNotMatch(size, /font-weight/);
  const weight = tabTypographyCSS({ size: null, weight: 600 });
  assert.match(weight, /font-weight: 600 !important/);
  assert.doesNotMatch(weight, /font-size/);
  const selectors = tabTypographyCSS({ size: 13, weight: 600 }).split('{')[0].split(',').map((s) => s.trim());
  assert.deepEqual(selectors, [
    "[data-slot='pane-tab'] [data-slot='pane-tab-label']",
    "[data-slot='pane-tab'] [data-slot='pane-tab-label'] *",
    "[data-slot='portal-session-tab'] .portal-session-tab-title",
  ]);
});

test('default keeps native typography and does not write storage on startup', () => {
  const f = fixture();
  let writes = 0;
  const model = createTabTypography({ storage: { ...f.storage, set() { writes++; } } });
  model.mount(f.document);
  assert.deepEqual(model.getSnapshot(), { size: null, weight: null });
  assert.equal(f.styles[0].textContent, '');
  assert.equal(writes, 0);
});

test('saved values apply, persist by readback, reset independently and dispose cleanly', () => {
  const f = fixture({ [TAB_FONT_SIZE_KEY]: 13, [TAB_FONT_WEIGHT_KEY]: 600 });
  const model = createTabTypography({ storage: f.storage });
  model.mount(f.document);
  assert.match(f.styles[0].textContent, /font-size: 13px.*font-weight: 600/);
  assert.equal(model.set('size', '14,5'), true);
  assert.equal(f.data.get(TAB_FONT_SIZE_KEY), 14.5);
  assert.match(f.styles[0].textContent, /font-size: 14.5px/);
  assert.equal(model.set('size', null), true);
  assert.equal(f.data.get(TAB_FONT_SIZE_KEY), null);
  assert.equal(f.data.get(TAB_FONT_WEIGHT_KEY), 600);
  assert.doesNotMatch(f.styles[0].textContent, /font-size/);
  assert.match(f.styles[0].textContent, /font-weight: 600/);
  assert.equal(model.set('weight', ''), true);
  assert.equal(f.styles[0].textContent, '');
  model.dispose(); model.dispose(); model.mount(f.document);
  assert.equal(f.styles.length, 0);
  assert.equal(model.set('size', 12), false);
});

test('invalid input and swallowed writes keep the applied values', () => {
  const f = fixture({ [TAB_FONT_WEIGHT_KEY]: 500 });
  const model = createTabTypography({ storage: f.storage });
  model.mount(f.document);
  const before = f.styles[0].textContent;
  assert.equal(model.set('weight', '550'), false);
  assert.match(model.getErrors().weight, /steps of 100/);
  assert.equal(model.getErrors().size, '');
  assert.equal(model.getSnapshot().weight, 500);
  assert.equal(f.styles[0].textContent, before);
  assert.equal(model.set('size', 12), true);
  assert.match(model.getErrors().weight, /steps of 100/, 'a valid size must not clear the weight error');
  assert.equal(model.set('size', 'big'), false);
  assert.match(model.getErrors().size, /8 and 20 px/);
  const failing = createTabTypography({ storage: { ...fixture().storage, set() {} } });
  assert.equal(failing.set('size', 13), false);
  assert.match(failing.getErrors().size, /could not be saved/);
  assert.equal(failing.getErrors().weight, '');
  assert.equal(failing.getSnapshot().size, null);
  assert.equal(model.set('weight', 700), true);
  assert.equal(model.getErrors().weight, '');
  assert.match(model.getErrors().size, /8 and 20 px/);
});

test('corrupt stored values fall back per field without rewriting storage', () => {
  const f = fixture({ [TAB_FONT_SIZE_KEY]: 'huge', [TAB_FONT_WEIGHT_KEY]: 700 });
  const model = createTabTypography({ storage: f.storage });
  assert.deepEqual(model.getSnapshot(), { size: null, weight: 700 });
  assert.equal(f.data.get(TAB_FONT_SIZE_KEY), 'huge');
  assert.match(model.getErrors().size, /tab font size could not be read/);
  assert.equal(model.getErrors().weight, '');
  const broken = createTabTypography({ storage: { get() { throw new Error('unavailable'); } } });
  assert.deepEqual(broken.getSnapshot(), { size: null, weight: null });
});
