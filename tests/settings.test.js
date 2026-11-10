import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSettings, saveSettings, DEFAULT_SETTINGS } from '../src/core/settings.js';

test('저장소가 없거나 깨져도 기본값', () => { assert.deepEqual(loadSettings(undefined), DEFAULT_SETTINGS);
  assert.deepEqual(loadSettings({ getItem() { throw new Error('denied'); } }), DEFAULT_SETTINGS);
  assert.deepEqual(loadSettings({ getItem: () => '{oops' }), DEFAULT_SETTINGS);
  assert.deepEqual(loadSettings({ getItem: () => JSON.stringify({ handedness: 'up', mode: 'triples', calibrationMs: 'x' }) }), DEFAULT_SETTINGS); });
test('보정값은 ±250으로', () => assert.equal(loadSettings({ getItem: () => JSON.stringify({ calibrationMs: 900 }) }).calibrationMs, 250));
test('저장과 불러오기', () => { const mem = new Map(); const st = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const s = { handedness: 'left', mode: 'doubles', calibrationMs: -40 }; assert.equal(saveSettings(st, s), true); assert.deepEqual(loadSettings(st), s);
  assert.equal(saveSettings({ setItem() { throw new Error('full'); } }, s), false); });
