import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createChatAgeTypography, CHAT_AGE_FONT_WEIGHT_KEY } from '../src/features/chat-age-typography.js';

function fixture(saved) {
  const data = new Map(saved === undefined ? [] : [[CHAT_AGE_FONT_WEIGHT_KEY, saved]]);
  const styles = [];
  const storage = { get: (key, fallback) => data.has(key) ? data.get(key) : fallback, set: (key, value) => data.set(key, value) };
  const document = { createElement: () => ({ setAttribute() {}, remove() { styles.splice(styles.indexOf(this), 1); } }), head: { appendChild: style => styles.push(style) } };
  return { data, styles, storage, document };
}

test('missing age weight keeps native typography without startup writes', () => {
  const f = fixture();
  const model = createChatAgeTypography(f);
  model.mount(f.document);
  assert.equal(model.getSnapshot(), null);
  assert.equal(model.getError(), '');
  assert.equal(f.styles[0].textContent, '');
  assert.equal(f.data.size, 0);
});

test('age weight applies supported values, persists, restores, resets and disposes', () => {
  const f = fixture(600);
  const model = createChatAgeTypography(f);
  model.mount(f.document);
  assert.equal(f.styles[0].textContent, '.portal-sidebar .portal-session-meta time { font-weight: 600; }\n');
  let notifications = 0;
  const unsubscribe = model.subscribe(() => notifications++);
  for (let weight = 100; weight <= 900; weight += 100) {
    assert.equal(model.set(String(weight)), true);
    assert.equal(f.data.get(CHAT_AGE_FONT_WEIGHT_KEY), weight);
    assert.equal(model.getSnapshot(), weight);
  }
  assert.equal(notifications, 9);
  unsubscribe();
  const restored = createChatAgeTypography(f);
  assert.equal(restored.getSnapshot(), 900);
  assert.equal(model.set(null), true);
  assert.equal(f.styles[0].textContent, '');
  assert.equal(f.data.get(CHAT_AGE_FONT_WEIGHT_KEY), null);
  model.dispose(); model.dispose(); model.mount(f.document);
  assert.equal(f.styles.length, 0);
  assert.equal(model.set(700), false);
});

test('invalid saved weights fall back without rewriting configuration', () => {
  for (const value of [undefined, null, '', 0, 99, 550, 1000, NaN, Infinity, true, {}, [], [700], 'bold', '600px', '6e2', '600.0']) {
    const f = fixture(value);
    const model = createChatAgeTypography(f);
    model.mount(f.document);
    assert.equal(model.getSnapshot(), null);
    assert.equal(f.styles[0].textContent, '');
    assert.equal(f.data.get(CHAT_AGE_FONT_WEIGHT_KEY), value);
  }
  const model = createChatAgeTypography({ storage: { get() { throw Error('unavailable'); } } });
  assert.equal(model.getSnapshot(), null);
  assert.match(model.getError(), /Hermes default is active/);
});

test('invalid input and failed storage keep the last verified age weight', () => {
  const f = fixture(500);
  const model = createChatAgeTypography(f);
  model.mount(f.document);
  for (const value of ['550', 'bold', '700px', Infinity, undefined, true, {}]) {
    assert.equal(model.set(value), false);
    assert.equal(model.getSnapshot(), 500);
    assert.equal(f.data.get(CHAT_AGE_FONT_WEIGHT_KEY), 500);
    assert.match(f.styles[0].textContent, /font-weight: 500/);
    assert.match(model.getError(), /steps of 100/);
  }
  assert.equal(model.set(700), true);
  assert.equal(model.getError(), '');
  const failed = createChatAgeTypography({ storage: { ...f.storage, set() {} } });
  assert.equal(failed.set(800), false);
  assert.equal(failed.getSnapshot(), 700);
  assert.match(failed.getError(), /could not be saved/);
});
