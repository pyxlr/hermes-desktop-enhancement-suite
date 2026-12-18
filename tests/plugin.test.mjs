import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { SourceTextModule, SyntheticModule, createContext } from 'node:vm';
import { startFeatures } from '../src/runtime.js';

async function loadArtifact() {
  const code = await readFile(new URL('../hdes/plugin.js', import.meta.url), 'utf8');
  const context = createContext({ document: {
    querySelector: () => null,
    documentElement: { dataset: { shell: 'portal' }, removeAttribute() {} },
    createElement: () => ({ setAttribute() {}, remove() {} }),
    head: { appendChild() {} },
  } });
  const element = (type, props) => ({ type, props });
  const react = new SyntheticModule(['jsx', 'jsxs'], function () {
    this.setExport('jsx', element);
    this.setExport('jsxs', element);
  }, { context });
  const hooks = new SyntheticModule(['useState', 'useSyncExternalStore', 'useEffect', 'useRef'], function () {
    this.setExport('useEffect', () => {});
    this.setExport('useRef', () => ({ current: null }));
    this.setExport('useState', (value) => [value, () => {}]);
    this.setExport('useSyncExternalStore', (_subscribe, snapshot) => snapshot());
  }, { context });
  const sdk = new SyntheticModule(['Button', 'Input', 'Switch', 'host', 'queryClient', 'useValue', 'Select', 'SelectTrigger', 'SelectValue', 'SelectContent', 'SelectItem'], function () {
    this.setExport('queryClient', {});
    this.setExport('useValue', atom => atom?.get());
    this.setExport('host', { agents: async () => ({ agents: [] }) });
    this.setExport('Button', 'button');
    this.setExport('Input', 'input');
    this.setExport('Switch', 'input');
    for (const name of ['Select', 'SelectTrigger', 'SelectValue', 'SelectContent', 'SelectItem']) this.setExport(name, name);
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

function fixture(saved = {}) {
  const pages = [];
  const cleanups = [];
  const storage = new Map(Object.entries(saved));
  return {
    pages,
    cleanups,
    ctx: {
      storage: {
        get: (key, fallback) => storage.has(key) ? storage.get(key) : fallback,
        set: (key, value) => storage.set(key, value),
      },
      registerSettingsPage(page) { pages.push(page); },
      register() {},
      onDispose(cleanup) { cleanups.push(cleanup); },
    },
  };
}

test('built artifact exports the stable, opt-in plugin contract', async () => {
  const plugin = await loadArtifact();
  assert.equal(plugin.id, 'hdes');
  assert.equal(plugin.name, 'Hermes Desktop Enhancement Suite');
  const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(plugin.version, version);
  assert.equal(plugin.build, execFileSync('git', ['rev-parse', '--verify', 'HEAD'], {
    cwd: new URL('../', import.meta.url), encoding: 'utf8',
  }).trim());
  assert.equal(plugin.defaultEnabled, false);
  assert.equal(typeof plugin.register, 'function');
});

test('built artifact registers a renderable settings page without extra capabilities', async () => {
  const plugin = await loadArtifact();
  const { ctx, pages, cleanups } = fixture();
  plugin.register(ctx);
  assert.equal(pages.length, 1);
  assert.equal(pages[0].id, 'settings');
  assert.equal(pages[0].title, 'HDES');
  const element = pages[0].render();
  const tree = element.type(element.props);
  assert.equal(tree.type, 'section');
  assert.equal(tree.props['aria-label'], 'HDES settings');
  const groups = tree.props.children[1].props.children;
  assert.deepEqual(Array.from(groups, (group) => group.props.title),
    ['General', 'Left Sidebar', 'Chats Sidebar', 'Chat', 'Right Sidebar']);
  const expand = (node) => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return Array.from(node, expand);
    if (typeof node.type === 'function') return expand(node.type(node.props));
    return { ...node, props: { ...node.props, children: expand(node.props.children) } };
  };
  const general = JSON.stringify(expand(groups[0]));
  const left = JSON.stringify(expand(groups[1]));
  const chats = JSON.stringify(expand(groups[2]));
  const rendered = JSON.stringify(expand(tree));
  const header = expand(tree.props.children[0]);
  const details = header.props.children[1];
  assert.equal(details.props['aria-label'], 'Plugin version and build');
  assert.deepEqual(Array.from(details.props.children, (node) => node.props.children),
    ['Version', plugin.version, 'Build', plugin.build]);
  assert.equal(details.props.children[3].props.style.overflowWrap, 'anywhere');
  assert.doesNotMatch(general, /Enable chat pin shortcuts/);
  assert.match(chats, /Enable chat pin shortcuts/);
  assert.match(chats, /Enable Dynamic Inbox/);
  assert.doesNotMatch(left, /Enable Dynamic Inbox/);
  assert.equal((rendered.match(/"aria-label":"Enable Dynamic Inbox"/g) ?? []).length, 1);
  assert.match(chats, /Show new chat as a header icon/);
  assert.match(chats, /Show agent on pinned chats/);
  assert.match(chats, /Show machine on pinned chats/);
  assert.match(chats, /Show agent logo instead of name/);
  assert.match(chats, /Drag chats into project folders/);
  assert.doesNotMatch(left, /Drag chats into project folders/);
  assert.equal((rendered.match(/"aria-label":"Drag chats into project folders"/g) ?? []).length, 1);
  assert.match(chats, /New chat icon background color/);
  assert.match(chats, /"type":"color"/);
  assert.doesNotMatch(left, /Enable chat pin shortcuts/);
  assert.match(left, /Navigation icon spacing/);
  assert.match(left, /Main sidebar font size/);
  assert.match(left, /Main sidebar font weight/);
  assert.doesNotMatch(chats, /Main sidebar font/);
  assert.match(left, /Enable hover expansion/);
  assert.equal((rendered.match(/"aria-label":"Enable chat pin shortcuts"/g) ?? []).length, 1);
  const chat = JSON.stringify(expand(groups[3]));
  assert.match(chat, /Tab font size \(px\)/);
  assert.match(chat, /Tab font weight/);
  assert.match(chat, /Chat tab pin shortcuts are configured in Chats Sidebar/);
  const applyNames = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.type === 'button' && node.props.type === 'submit') applyNames.push(node.props['aria-label'] ?? node.props.children);
    walk(node.props?.children);
  };
  walk(expand(tree));
  assert.deepEqual(applyNames, ['Apply', 'Apply Main sidebar font size (px)', 'Apply Main sidebar font weight', 'Apply hover settings', 'Apply Sidebar padding per side (px)', 'Apply Project chat indentation (px)', 'Apply Extra vertical spacing between chat entries (px)', 'Apply Project name font size (px)', 'Apply Project name font weight', 'Apply Project name font color', 'Apply Tab font size (px)', 'Apply Tab font weight']);
  assert.match(chats, /Sidebar padding per side/);
  assert.match(chats, /Project chat indentation/);
  assert.match(chats, /Individual colors always take priority/);
  assert.match(chats, /Project name font size \(px\)/);
  assert.match(chats, /Project name font weight/);
  assert.match(chats, /Project name font color/);
  assert.match(chats, /Chat age font weight/);
  assert.doesNotMatch(left, /Chat age font weight/);
  assert.equal((rendered.match(/"aria-labelledby":"hdes-chat-age-label"/g) ?? []).length, 1);
  assert.equal((chats.match(/"type":"SelectItem"/g) ?? []).length, 10);
  assert.match(chats, /"value":"default"/);
  assert.match(chats, /"value":"900"/);
  assert.match(chats, /Hermes default/);
  assert.equal(cleanups.length, 15);
  for (const cleanup of cleanups) { cleanup(); cleanup(); }
});

test('a tab typography error marks and describes only its own input', async () => {
  const plugin = await loadArtifact();
  const { ctx, pages } = fixture({ 'tab-font-size.v1': 'huge', 'tab-font-weight.v1': 600 });
  plugin.register(ctx);
  const expand = (node) => {
    if (!node || typeof node !== 'object') return node;
    if (Array.isArray(node)) return Array.from(node, expand);
    if (typeof node.type === 'function') return expand(node.type(node.props));
    return { ...node, props: { ...node.props, children: expand(node.props.children) } };
  };
  const inputs = [];
  const alerts = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (node.type === 'input' && node.props.inputMode) inputs.push(node.props);
    if (node.props?.role === 'alert' && /^hdes-tab-/.test(node.props.id ?? '')) alerts.push(node.props);
    walk(node.props?.children);
  };
  const element = pages[0].render();
  walk(expand(element.type(element.props)));
  const [size, weight] = inputs.filter((props) => /hdes-tab-typography-help/.test(props['aria-describedby']));
  assert.equal(size['aria-invalid'], true);
  assert.equal(size['aria-describedby'], 'hdes-tab-typography-help hdes-tab-size-error');
  assert.equal(weight['aria-invalid'], false);
  assert.equal(weight['aria-describedby'], 'hdes-tab-typography-help');
  assert.equal(weight.value, '600');
  assert.deepEqual(alerts.map((props) => props.id), ['hdes-tab-size-error']);
  assert.match(alerts[0].children, /tab font size could not be read/);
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