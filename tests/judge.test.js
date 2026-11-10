import { test } from 'node:test';
import assert from 'node:assert/strict';
import { judgeTap, nearWindowMs, isExpired } from '../src/core/judge.js';
import { CONFIG } from '../src/config.js';

const J = CONFIG.judge;
test('경계값', () => { assert.equal(judgeTap(55, 333, J), 'perfect'); assert.equal(judgeTap(-55, 333, J), 'perfect'); assert.equal(judgeTap(55.1, 333, J), 'good');
  assert.equal(judgeTap(-130, 333, J), 'good'); assert.equal(judgeTap(-130.1, 333, J), 'early'); assert.equal(judgeTap(131, 333, J), 'late');
  assert.equal(judgeTap(-334, 333, J), null); assert.equal(judgeTap(334, 333, J), null); });
test('판정 구간은 0.5박', () => { assert.equal(Math.round(nearWindowMs(90, J)), 333); assert.equal(nearWindowMs(150, J), 200); });
test('만료', () => { assert.equal(isExpired(130, J), false); assert.equal(isExpired(130.1, J), true); });
