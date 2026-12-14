import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createNavigationHover, parseHoverSettings } from '../src/features/navigation-hover.js';

function fixture() {
  const timers = new Map(); let id = 0;
  const handlers = new Map(); const data = new Map();
  const nav = { dataset: { collapsed: 'true' }, isConnected: true,
    contains: (el) => el === nav || el === button,
    closest: () => nav,
    querySelector: () => button,
  };
  const button = { disabled: false, tagName: 'BUTTON',
    click() { nav.dataset.collapsed = nav.dataset.collapsed === 'true' ? 'false' : 'true'; },
  };
  const document = { documentElement: { dataset: { shell: 'portal' } }, activeElement: null,
    addEventListener: (name, fn) => handlers.set(name, fn),
    removeEventListener: (name) => handlers.delete(name),
  };
  const model = createNavigationHover({ storage: {
    get: (key, fallback) => data.get(key) ?? fallback,
    set: (key, value) => data.set(key, value),
  } }, { setTimeout(fn, delay) { timers.set(++id, { fn, delay }); return id; }, clearTimeout: (key) => timers.delete(key) });
  model.mount(document);
  const event = (name, relatedTarget = null, target = nav) => handlers.get(name)?.({ target, relatedTarget, pointerType: 'mouse' });
  const flush = () => { const pending = [...timers.values()]; timers.clear(); pending.forEach(({ fn }) => fn()); };
  return { model, nav, button, document, timers, handlers, data, event, flush };
}

test('hover preferences validate delays and remain disabled by default', () => {
  assert.deepEqual(parseHoverSettings({ enabled: true, expandDelay: '150', collapseDelay: '300' }), { enabled: true, expandDelay: 150, collapseDelay: 300 });
  for (const value of ['', '-1', '10001', '1.5', '10ms']) {
    assert.throws(() => parseHoverSettings({ enabled: true, expandDelay: value, collapseDelay: 0 }));
  }
  const f = fixture(); assert.equal(f.model.getSnapshot().enabled, false);
  assert.equal(f.handlers.size, 0);
});

test('hover opens and closes with independent delays and cancels rapid crossings', () => {
  const f = fixture(); f.model.set({ enabled: true, expandDelay: 150, collapseDelay: 400 });
  f.event('pointerover'); assert.equal([...f.timers.values()][0].delay, 150);
  f.event('pointerout'); assert.equal(f.timers.size, 0);
  f.event('pointerover'); f.flush(); assert.equal(f.nav.dataset.collapsed, 'false');
  f.event('pointerout'); assert.equal([...f.timers.values()][0].delay, 400);
  f.event('pointerover'); assert.equal(f.timers.size, 0);
  f.event('pointerout'); f.flush(); assert.equal(f.nav.dataset.collapsed, 'true');
});

test('manual expansion, dragging and keyboard focus are preserved', () => {
  const f = fixture(); f.model.set({ enabled: true, expandDelay: 0, collapseDelay: 0 });
  f.nav.dataset.collapsed = 'false'; f.event('pointerover'); f.event('pointerout'); f.flush();
  assert.equal(f.nav.dataset.collapsed, 'false');
  f.nav.dataset.collapsed = 'true'; f.nav.dataset.dragging = 'true';
  f.event('pointerover'); f.flush(); assert.equal(f.nav.dataset.collapsed, 'true');
  delete f.nav.dataset.dragging; f.event('pointerout'); f.event('pointerover'); f.flush();
  f.document.activeElement = f.nav; f.event('pointerout'); f.flush(); assert.equal(f.nav.dataset.collapsed, 'false');
  f.document.activeElement = null; f.event('focusout'); f.flush(); assert.equal(f.nav.dataset.collapsed, 'true');
});

test('disable restores only owned expansion and cancels all work', () => {
  const f = fixture(); f.model.set({ enabled: true, expandDelay: 0, collapseDelay: 0 });
  f.event('pointerover'); f.flush(); f.event('pointerout'); f.model.dispose(); f.model.dispose();
  assert.equal(f.nav.dataset.collapsed, 'true'); assert.equal(f.timers.size, 0); assert.equal(f.handlers.size, 0);
  assert.equal(f.model.set({ enabled: true, expandDelay: 0, collapseDelay: 0 }), false);
});

test('classic shell and unavailable compact toggle never expand', () => {
  const f = fixture(); f.model.set({ enabled: true, expandDelay: 0, collapseDelay: 0 });
  f.document.documentElement.dataset.shell = 'classic'; f.event('pointerover'); f.flush();
  assert.equal(f.nav.dataset.collapsed, 'true');
  f.document.documentElement.dataset.shell = 'portal'; f.nav.querySelector = () => null;
  f.event('pointerover'); f.flush(); assert.equal(f.nav.dataset.collapsed, 'true');
  f.handlers.get('pointerover')({ target: f.nav, pointerType: 'touch' });
  assert.equal(f.timers.size, 0);
});

test('pin prevents collapse and unpin resumes the collapse delay', () => {
  const f = fixture(); f.model.set({ enabled: true, expandDelay: 0, collapseDelay: 300 });
  f.event('pointerover'); f.flush();
  assert.equal(f.model.togglePin(f.nav), true);
  assert.equal(f.model.isPinned(), true);
  f.event('pointerout'); f.flush();
  assert.equal(f.nav.dataset.collapsed, 'false');
  assert.equal(f.timers.size, 0);
  f.model.togglePin(f.nav);
  assert.equal([...f.timers.values()][0].delay, 300);
  f.flush(); assert.equal(f.nav.dataset.collapsed, 'true');
});
