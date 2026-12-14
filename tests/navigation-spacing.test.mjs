import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createNavigationSpacing, parseNavigationSpacing, NAVIGATION_SPACING_KEY } from '../src/features/navigation-spacing.js';

function fixture(saved = null) {
  const data = new Map([[NAVIGATION_SPACING_KEY, saved]]);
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

test('spacing accepts zero, decimals, comma decimal separators and default', () => {
  for (const [input, expected] of [[0, 0], ['4,5', 4.5], ['24', 24], [null, null], ['', null]]) {
    assert.equal(parseNavigationSpacing(input), expected);
  }
  for (const input of [-1, 25, NaN, Infinity, '4px', '2e1', {}, true]) {
    assert.throws(() => parseNavigationSpacing(input), /0 and 24/);
  }
});

test('default does not change geometry or persist settings during startup', () => {
  const f = fixture();
  let writes = 0;
  const model = createNavigationSpacing({ storage: { ...f.storage, set() { writes++; } } });
  model.mount(f.document);
  assert.equal(f.styles[0].textContent, '');
  assert.equal(writes, 0);
});

test('saved spacing applies, persists by readback, resets and disposes cleanly', () => {
  const f = fixture(4);
  const model = createNavigationSpacing({ storage: f.storage });
  model.mount(f.document);
  assert.match(f.styles[0].textContent, /padding-inline: 4px/);
  assert.equal(model.set('6,5'), true);
  assert.equal(f.data.get(NAVIGATION_SPACING_KEY), 6.5);
  assert.match(f.styles[0].textContent, /padding-inline: 6.5px/);
  assert.equal(model.set(null), true);
  assert.equal(f.styles[0].textContent, '');
  model.dispose(); model.dispose(); model.mount(f.document);
  assert.equal(f.styles.length, 0);
  assert.equal(model.set(4), false);
});

test('swallowed storage write failures leave the existing geometry unchanged', () => {
  const f = fixture(8);
  const model = createNavigationSpacing({ storage: { ...f.storage, set() {} } });
  model.mount(f.document);
  const before = f.styles[0].textContent;
  assert.equal(model.set(4), false);
  assert.equal(model.getSnapshot(), 8);
  assert.equal(f.styles[0].textContent, before);
  assert.match(model.getError(), /could not be saved/);
});

test('read failures and corrupt stored values fall back without rewriting storage', () => {
  const f = fixture('invalid');
  const model = createNavigationSpacing({ storage: f.storage });
  model.mount(f.document);
  assert.equal(model.getSnapshot(), null);
  assert.equal(f.data.get(NAVIGATION_SPACING_KEY), 'invalid');
  assert.match(model.getError(), /could not be read/);
  const broken = createNavigationSpacing({ storage: { get() { throw new Error('unavailable'); } } });
  assert.equal(broken.getSnapshot(), null);
});
