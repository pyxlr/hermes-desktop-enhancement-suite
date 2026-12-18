import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createProjectTypography, parseProjectFontColor,
  PROJECT_FONT_SIZE_KEY, PROJECT_FONT_WEIGHT_KEY, PROJECT_FONT_COLOR_KEY,
} from '../src/features/project-typography.js';

const keys = { size: PROJECT_FONT_SIZE_KEY, weight: PROJECT_FONT_WEIGHT_KEY, color: PROJECT_FONT_COLOR_KEY };
function fixture(saved = {}) {
  const data = new Map(Object.entries(saved));
  const storage = {
    get: (key, fallback) => data.has(key) ? data.get(key) : fallback,
    set: (key, value) => data.set(key, value),
  };
  return { data, storage, model: createProjectTypography({ storage }) };
}

test('missing preferences retain native typography without writing old storage', () => {
  const f = fixture({ unrelated: 42 });
  assert.deepEqual(f.model.getSnapshot(), { size: null, weight: null, color: null });
  assert.deepEqual([...f.data], [['unrelated', 42]]);
  assert.deepEqual(f.model.getErrors(), { size: '', weight: '', color: '' });
});

test('size, weight and color persist and reset independently across reload', () => {
  const f = fixture();
  const values = { size: '12,5', weight: '600', color: '#AbCdEf' };
  for (const [field, value] of Object.entries(values)) assert.equal(f.model.set(field, value), true);
  assert.deepEqual(f.model.getSnapshot(), { size: 12.5, weight: 600, color: '#abcdef' });
  assert.deepEqual(createProjectTypography(f).getSnapshot(), f.model.getSnapshot());
  for (const field of Object.keys(keys)) {
    const previous = f.model.getSnapshot();
    assert.equal(f.model.set(field, null), true);
    assert.deepEqual(f.model.getSnapshot(), { ...previous, [field]: null });
    assert.equal(f.data.get(keys[field]), null);
    assert.deepEqual(createProjectTypography(f).getSnapshot(), f.model.getSnapshot());
  }
});

test('validation uses existing numeric limits and six-digit hex colors', () => {
  const f = fixture();
  for (const value of [8, 20, '10.5']) assert.equal(f.model.set('size', value), true);
  for (const value of [100, 900, '500']) assert.equal(f.model.set('weight', value), true);
  for (const [field, values] of Object.entries({
    size: [7.9, 20.1, -1, NaN, Infinity, '12px', '1e1', true, {}, undefined],
    weight: [99, 1000, 550, 'bold', '600.5', true, undefined],
    color: ['red', '#abc', '#12345678', 'rgb(1,2,3)', '#ffffff; color:red', true, {}, undefined],
  })) {
    const before = f.model.getSnapshot()[field];
    for (const value of values) {
      assert.equal(f.model.set(field, value), false);
      assert.equal(f.model.getSnapshot()[field], before);
    }
    assert.ok(f.model.getErrors()[field]);
  }
  assert.equal(parseProjectFontColor(' #ABCDEF '), '#abcdef');
  assert.equal(parseProjectFontColor(''), null);
  assert.equal(parseProjectFontColor(null), null);
});

test('corrupt values fall back per field without rewriting saved preferences', () => {
  for (const field of Object.keys(keys)) {
    const saved = { [keys.size]: 13, [keys.weight]: 600, [keys.color]: '#abcdef', [keys[field]]: 'invalid' };
    const f = fixture(saved);
    assert.deepEqual(f.model.getSnapshot(), { size: 13, weight: 600, color: '#abcdef', [field]: null });
    assert.deepEqual(Object.fromEntries(f.data), saved);
    assert.match(f.model.getErrors()[field], /Hermes default is active/);
  }
});

test('failed reads and swallowed writes keep defaults and expose field-specific errors', () => {
  const model = createProjectTypography({ storage: { get() { throw new Error('offline'); } } });
  assert.deepEqual(model.getSnapshot(), { size: null, weight: null, color: null });
  const f = fixture();
  const failing = createProjectTypography({ storage: { ...f.storage, set() {} } });
  assert.equal(failing.set('color', '#abcdef'), false);
  assert.match(failing.getErrors().color, /could not be saved/);
  assert.equal(failing.getErrors().size, '');
  assert.equal(failing.getSnapshot().color, null);
});

test('field errors stay independent and disposal stops writes and notifications', () => {
  const f = fixture();
  let notifications = 0;
  const unsubscribe = f.model.subscribe(() => notifications++);
  assert.equal(f.model.set('size', 'invalid'), false);
  assert.equal(f.model.set('weight', 700), true);
  assert.ok(f.model.getErrors().size);
  assert.equal(f.model.getErrors().weight, '');
  assert.equal(notifications, 2);
  unsubscribe();
  f.model.dispose(); f.model.dispose();
  assert.equal(f.model.set('color', '#abcdef'), false);
  assert.equal(f.data.has(keys.color), false);
  assert.equal(notifications, 2);
});
