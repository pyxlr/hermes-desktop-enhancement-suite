import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SourceTextModule, SyntheticModule, createContext } from 'node:vm';
import { startFeatures } from '../src/runtime.js';

async function loadArtifact() {
  const code = await readFile(new URL('../dist/hdep/plugin.js', import.meta.url), 'utf8');
  const context = createContext({ document: {
    querySelector: () => null,
    documentElement: { dataset: { shell: 'portal' } },
    createElement: () => ({ setAttribute() {}, remove() {} }),
    head: { appendChild() {} },
  } });
  const element = (type, props) => ({ type, props });
  const react = new SyntheticModule(['jsx', 'jsxs'], function () {
    this.setExport('jsx', element);
    this.setExport('jsxs', element);
  }, { context });
  const hooks = new SyntheticModule(['useState', 'useSyncExternalStore'], function () {
    this.setExport('useState', (value) => [value, () => {}]);
    this.setExport('useSyncExternalStore', (_subscribe, snapshot) => snapshot());
  }, { context });
  const sdk = new SyntheticModule(['Button', 'Input', 'Switch'], function () {
    this.setExport('Button', 'button');
    this.setExport('Input', 'input');
    this.setExport('Switch', 'input');
  }, { context });
  const module = new SourceTextModule(code, { context });
  await module.link((specifier) => {
    const allowed = { 'react/jsx-runtime': react, react: hooks, '@hermes/plugin-sdk': sdk };
    assert.ok(allowed[specifier], 'Artifact contains an unexpected runtime import');
    return allowed[specifier];
  });
  await module.evaluate();
  return module.namespace.default;
}

function fixture() {
  const pages = [];
  const cleanups = [];
  const storage = new Map();
  return {
    pages,
    cleanups,
    ctx: {
      storage: {
        get: (key, fallback) => storage.has(key) ? storage.get(key) : fallback,
        set: (key, value) => storage.set(key, value),
      },
      registerSettingsPage(page) { pages.push(page); },
      onDispose(cleanup) { cleanups.push(cleanup); },
    },
  };
}

test('built artifact exports the stable, opt-in plugin contract', async () => {
  const plugin = await loadArtifact();
  assert.equal(plugin.id, 'hdep');
  assert.equal(plugin.name, 'Hermes Desktop Enhancement Plugin');
  assert.equal(plugin.defaultEnabled, false);
  assert.equal(typeof plugin.register, 'function');
});

test('built artifact registers a renderable settings page without extra capabilities', async () => {
  const plugin = await loadArtifact();
  const { ctx, pages, cleanups } = fixture();
  plugin.register(ctx);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].id, 'settings');
  assert.equal(pages[0].title, 'HDEP');
  const element = pages[0].render();
  const tree = element.type(element.props);
  assert.equal(tree.type, 'section');
  assert.equal(tree.props['aria-label'], 'HDEP settings');
  assert.match(JSON.stringify(tree), /Navigation icon spacing/);
  assert.equal(cleanups.length, 4);
  for (const cleanup of cleanups) { cleanup(); cleanup(); }
});

test('built artifact fails clearly on an unsupported host', async () => {
  const plugin = await loadArtifact();
  assert.throws(() => plugin.register({}), /plugin settings-page API/);
});

test('feature cleanup runs in reverse order and only once', () => {
  const calls = [];
  const { ctx, cleanups } = fixture();
  const dispose = startFeatures(ctx, ['first', 'second'].map((id) => ({
    register() {
      calls.push(`start:${id}`);
      return () => calls.push(`stop:${id}`);
    },
  })));
  dispose();
  cleanups[0]();
  assert.deepEqual(calls, ['start:first', 'start:second', 'stop:second', 'stop:first']);
});

test('initialization failure rolls back initialized features', () => {
  const calls = [];
  const { ctx, cleanups } = fixture();
  assert.throws(() => startFeatures(ctx, [
    { register: () => () => calls.push('rollback') },
    { register: () => { throw new Error('broken feature'); } },
  ]), /broken feature/);
  cleanups[0]();
  assert.deepEqual(calls, ['rollback']);
});

test('cleanup failure does not prevent other features from cleaning up', () => {
  const calls = [];
  const { ctx, cleanups } = fixture();
  startFeatures(ctx, [
    { register: () => () => calls.push('cleaned') },
    { register: () => () => { throw new Error('cleanup failure'); } },
  ]);
  assert.throws(() => cleanups[0](), AggregateError);
  assert.deepEqual(calls, ['cleaned']);
  cleanups[0]();
});

test('initialization preserves both registration and rollback errors', () => {
  const { ctx } = fixture();
  assert.throws(() => startFeatures(ctx, [
    { register: () => () => { throw new Error('rollback failure'); } },
    { register: () => { throw new Error('registration failure'); } },
  ]), (error) => {
    assert.ok(error instanceof AggregateError);
    assert.equal(error.errors[0].message, 'registration failure');
    assert.equal(error.errors[1].errors[0].message, 'rollback failure');
    return true;
  });
});
