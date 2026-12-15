import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createChatNewIcon, NEW_CHAT_ICON_KEY, NEW_CHAT_COLOR_KEY } from '../src/features/chat-new-icon.js';

test('new chat icon is opt-in and persists with readback', () => {
  const data = new Map();
  const model = createChatNewIcon({ storage: { get: (k, fallback) => data.has(k) ? data.get(k) : fallback, set: (k, v) => data.set(k, v) } });
  assert.equal(model.getSnapshot(), false);
  assert.equal(model.set(true), true);
  assert.equal(data.get(NEW_CHAT_ICON_KEY), true);
  assert.equal(model.getColor(), null);
  assert.equal(model.setColor('#Aa12Ff'), true);
  assert.equal(model.getColor(), '#aa12ff');
  assert.equal(data.get(NEW_CHAT_COLOR_KEY), '#aa12ff');
  assert.equal(model.setColor('red'), false);
  assert.equal(model.getColor(), '#aa12ff');
  const reloaded = createChatNewIcon({ storage: { get: (k, fallback) => data.has(k) ? data.get(k) : fallback } });
  assert.equal(reloaded.getColor(), '#aa12ff');
  reloaded.dispose();
  assert.equal(model.setColor(null), true);
  assert.equal(model.getColor(), null);
  model.dispose(); model.dispose();
  assert.equal(model.set(false), false);
});

test('failed new chat icon readback does not enable the feature', () => {
  const model = createChatNewIcon({ storage: { get: (_k, fallback) => fallback, set() {} } });
  assert.equal(model.set(true), false);
  assert.equal(model.getSnapshot(), false);
  assert.match(model.getError(), /could not be saved/);
  assert.equal(model.setColor('#abcdef'), false);
  assert.equal(model.getColor(), null);
  model.dispose();
});
