import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';

test('같은 시드는 같은 수열', () => { const a = createRng(7), b = createRng(7); for (let i = 0; i < 5; i++) assert.equal(a(), b()); });
test('다른 시드는 다른 수열', () => assert.notEqual(createRng(1)(), createRng(2)()));
test('값은 [0,1)', () => { const r = createRng(3); for (let i = 0; i < 1000; i++) { const v = r(); assert.ok(v >= 0 && v < 1); } });
