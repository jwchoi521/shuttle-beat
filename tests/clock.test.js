import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventToAudioTime, tapOffsetMs, calibrationFromTaps } from '../src/core/clock.js';
import { CONFIG } from '../src/config.js';

const near = (a, b) => Math.abs(a - b) < 1e-9;
test('이벤트 시각 변환', () => assert.ok(near(eventToAudioTime(980, 1000, 5), 4.98)));
test('기준이 다르거나 미래인 timeStamp는 지금으로', () => { assert.equal(eventToAudioTime(1.7e12, 1000, 5), 5); assert.equal(eventToAudioTime(1500, 1000, 5), 5); assert.equal(eventToAudioTime(NaN, 1000, 5), 5); });
test('탭 오차', () => assert.equal(Math.round(tapOffsetMs({ tapAudioTime: 2.13, calibMs: 30, targetTime: 2, latency: 0.05 })), 50));
test('보정: 정확하면 0, 일정하게 늦으면 그 값', () => { const c = [1, 1.6, 2.2, 2.8, 3.4, 4.0, 4.6, 5.2];
  assert.equal(calibrationFromTaps({ tapTimes: c.map(t => t + 0.02), clickTimes: c, latency: 0.02, config: CONFIG }), 0);
  assert.equal(calibrationFromTaps({ tapTimes: c.map(t => t + 0.1), clickTimes: c, latency: 0, config: CONFIG }), 100); });
test('보정: 튀는 값에 강하고, 적으면 null, 크면 250', () => { const c = [1, 1.6, 2.2, 2.8, 3.4];
  assert.equal(calibrationFromTaps({ tapTimes: [1.05, 1.65, 2.25, 2.85, 3.75], clickTimes: c, latency: 0, config: CONFIG }), 50);
  assert.equal(calibrationFromTaps({ tapTimes: [1.05, 1.65, 2.25], clickTimes: c, latency: 0, config: CONFIG }), null);
  assert.equal(calibrationFromTaps({ tapTimes: c.map(t => t + 0.28), clickTimes: c, latency: 0, config: CONFIG }), 250); });
