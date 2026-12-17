import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPinnedChatDetails, projectPinnedLabel, PINNED_AGENT_KEY, PINNED_MACHINE_KEY, PINNED_LOGO_KEY } from '../src/features/pinned-chat-details.js';

test('pinned labels support every visibility combination and absent machines', () => {
  assert.equal(projectPinnedLabel('default · workstation', true, true), 'default · workstation');
  assert.equal(projectPinnedLabel('default · workstation', true, false), 'default');
  assert.equal(projectPinnedLabel('default · workstation', false, true), 'workstation');
  assert.equal(projectPinnedLabel('default · workstation', false, false), '');
  assert.equal(projectPinnedLabel('default', false, true), '');
  assert.equal(projectPinnedLabel('default', true, false), 'default');
});

test('preferences are independent, persistent and default to the native display', () => {
  const saved = new Map();
  const ctx = { storage: { get: (key, fallback) => saved.has(key) ? saved.get(key) : fallback,
    set: (key, value) => saved.set(key, value) } };
  const model = createPinnedChatDetails(ctx);
  assert.equal(model.getAgent(), true); assert.equal(model.getMachine(), true);
  assert.equal(model.getLogo(), false);
  assert.equal(saved.size, 0);
  assert.equal(model.setAgent(false), true);
  assert.equal(saved.get(PINNED_AGENT_KEY), false);
  assert.equal(model.getMachine(), true);
  assert.equal(model.setMachine(false), true);
  assert.equal(saved.get(PINNED_MACHINE_KEY), false);
  assert.equal(model.setLogo(true), true);
  assert.equal(saved.get(PINNED_LOGO_KEY), true);
  const restored = createPinnedChatDetails(ctx);
  assert.equal(restored.getAgent(), false); assert.equal(restored.getMachine(), false);
  assert.equal(restored.getLogo(), true);
  assert.equal(model.setAgent('false'), false);
  model.dispose(); model.dispose();
  assert.equal(model.setMachine(true), false);
});

test('failed readback retains the applied preference and reports an error', () => {
  const model = createPinnedChatDetails({ storage: { get: (_key, fallback) => fallback, set() {} } });
  assert.equal(model.setAgent(false), false);
  assert.equal(model.getAgent(), true);
  assert.match(model.getError(), /could not be saved/);
});
