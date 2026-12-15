import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSessionShiftPin } from '../src/features/session-shift-pin.js';

test('disabled by default, persisted enable and idempotent cleanup', () => {
  const data = new Map(); const handlers = new Map();
  const model = createSessionShiftPin({ storage: { get: (key, fallback) => data.has(key) ? data.get(key) : fallback, set: (key, value) => data.set(key, value) } });
  model.mount({ addEventListener: (name, fn) => handlers.set(name, fn), removeEventListener: (name) => handlers.delete(name) });
  assert.equal(model.getSnapshot(), false); assert.equal(handlers.size, 0);
  assert.equal(model.set(true), true); assert.equal(handlers.size, 2);
  model.dispose(); model.dispose(); assert.equal(handlers.size, 0);
  assert.equal(model.set(true), false);
});

test('failed preference readback preserves disabled behavior', () => {
  const model = createSessionShiftPin({ storage: { get: (_key, fallback) => fallback, set() {} } });
  assert.equal(model.set(true), false);
  assert.equal(model.getSnapshot(), false);
  assert.match(model.getError(), /could not be saved/);
});
