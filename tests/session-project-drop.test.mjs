import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSessionProjectDrop, parseSessionKey, SESSION_PROJECT_DROP_KEY } from '../src/features/session-project-drop.js';

const storage = (data = new Map()) => ({
  get: (key, fallback) => data.has(key) ? data.get(key) : fallback,
  set: (key, value) => data.set(key, value),
});

function fakeDocument() {
  const handlers = new Map();
  const appended = [];
  const view = {
    addEventListener: (name, fn, capture) => { assert.equal(capture, true); handlers.set(name, fn); },
    removeEventListener: (name, fn) => { if (handlers.get(name) === fn) handlers.delete(name); },
    setTimeout, clearTimeout,
  };
  const document = {
    defaultView: view,
    documentElement: { dataset: { shell: 'portal' }, removeAttribute(name) { delete this.dataset[name]; } },
    head: { appendChild: (node) => { appended.push(node); node.isConnected = true; } },
    createElement: () => ({ dataset: {}, remove() { this.isConnected = false; } }),
    querySelectorAll: () => [],
  };
  return { document, handlers, appended };
}

test('native session keys parse to exact owner-qualified identifiers', () => {
  assert.deepEqual(parseSessionKey('["conn-1","research","20260101_abc"]'),
    { connectionId: 'conn-1', profile: 'research', id: '20260101_abc' });
  assert.deepEqual(parseSessionKey('["","default","s1"]'), { connectionId: '', profile: 'default', id: 's1' });
  for (const invalid of [null, '', 'not json', '{}', '["a","b"]', '["a","b",""]', '["a","",  "id"]',
    '["a","b",3]', '["a","b","c","d"]', '[null,"b","c"]', 'x'.repeat(5000)]) {
    assert.equal(parseSessionKey(invalid), null, String(invalid).slice(0, 40));
  }
});

test('drag into projects is disabled by default and attaches nothing', () => {
  const data = new Map();
  const model = createSessionProjectDrop({ storage: storage(data) });
  const { document, handlers, appended } = fakeDocument();
  model.mount(document);
  assert.equal(model.getSnapshot(), false);
  assert.equal(handlers.size, 0);
  assert.equal(appended.length, 0);
  assert.equal(data.size, 0, 'registration must not write defaults');
  model.dispose();
});

test('enable persists with readback, attaches capture listeners and disposes idempotently', () => {
  const data = new Map();
  const model = createSessionProjectDrop({ storage: storage(data) });
  const { document, handlers, appended } = fakeDocument();
  model.mount(document);
  let notified = 0;
  model.subscribe(() => notified++);
  assert.equal(model.set(true), true);
  assert.equal(data.get(SESSION_PROJECT_DROP_KEY), true);
  assert.deepEqual([...handlers.keys()].sort(),
    ['blur', 'keydown', 'pointercancel', 'pointerdown', 'pointermove', 'pointerup']);
  assert.equal(appended.length, 1);
  assert.equal(appended[0].dataset.hdes, 'session-project-drop');
  assert.ok(notified > 0);
  assert.equal(model.set(false), true);
  assert.equal(handlers.size, 0);
  assert.equal(appended[0].isConnected, false);
  assert.equal(model.set(true), true);
  model.dispose(); model.dispose();
  assert.equal(handlers.size, 0);
  assert.equal(appended[1].isConnected, false);
  assert.equal(model.set(true), false, 'a disposed controller must not re-enable');
});

test('a saved preference re-enables after reload and a second controller stays independent', () => {
  const data = new Map([[SESSION_PROJECT_DROP_KEY, true]]);
  const first = createSessionProjectDrop({ storage: storage(data) });
  const a = fakeDocument();
  first.mount(a.document);
  assert.equal(a.handlers.size, 6);
  first.dispose();
  assert.equal(a.handlers.size, 0);
  const reloaded = createSessionProjectDrop({ storage: storage(data) });
  const b = fakeDocument();
  reloaded.mount(b.document);
  assert.equal(reloaded.getSnapshot(), true);
  assert.equal(b.handlers.size, 6);
  reloaded.dispose();
  assert.equal(b.handlers.size, 0);
});

test('invalid values and failed readback keep native behavior and report errors', () => {
  const model = createSessionProjectDrop({ storage: { get: (_key, fallback) => fallback, set() {} } });
  const { document, handlers } = fakeDocument();
  model.mount(document);
  assert.equal(model.set(true), false);
  assert.equal(model.getSnapshot(), false);
  assert.equal(handlers.size, 0);
  assert.match(model.getError(), /could not be saved/);
  assert.equal(model.set('true'), false);
  assert.match(model.getError(), /Choose whether/);
  const corrupt = createSessionProjectDrop({ storage: storage(new Map([[SESSION_PROJECT_DROP_KEY, 'yes']])) });
  assert.equal(corrupt.getSnapshot(), false);
  model.dispose(); corrupt.dispose();
});
