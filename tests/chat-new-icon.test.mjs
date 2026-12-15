import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createChatNewIcon, NEW_CHAT_ICON_KEY } from '../src/features/chat-new-icon.js';

test('new chat icon is opt-in and persists with readback', () => {
  const data = new Map();
  const model = createChatNewIcon({ storage: { get: (k, fallback) => data.has(k) ? data.get(k) : fallback, set: (k, v) => data.set(k, v) } });
  assert.equal(model.getSnapshot(), false);
  assert.equal(model.set(true), true);
  assert.equal(data.get(NEW_CHAT_ICON_KEY), true);
  model.dispose(); model.dispose();
  assert.equal(model.set(false), false);
});

test('failed new chat icon readback does not enable the feature', () => {
  const model = createChatNewIcon({ storage: { get: (_k, fallback) => fallback, set() {} } });
  assert.equal(model.set(true), false);
  assert.equal(model.getSnapshot(), false);
  assert.match(model.getError(), /could not be saved/);
  model.dispose();
});
