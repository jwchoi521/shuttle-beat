import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventToAudioTime, tapOffsetMs, calibrationFromTaps, heardBeat } from '../src/core/clock.js';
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
// 80BPM 클릭(0.75초 간격) 기준의 엉터리 탭
const C80 = Array.from({ length: 8 }, (_, k) => 1 + k * 0.75);
test('보정: 엇박에 탭하면 값을 바꾸지 않는다', () => assert.equal(calibrationFromTaps({ tapTimes: C80.map(t => t + 0.375), clickTimes: C80, latency: 0, config: CONFIG }), null));
test('보정: 한 클릭에 여러 번 탭해도 한 번으로 친다', () => assert.equal(calibrationFromTaps({ tapTimes: [1.0, 1.02, 1.04, 1.06, 1.08], clickTimes: C80, latency: 0, config: CONFIG }), null));
test('보정: 마구 두드려 흩어지면 값을 바꾸지 않는다', () => {
  const offs = [-0.2, 0.15, -0.05, 0.22, 0, 0.1, -0.18, 0.2];
  assert.equal(calibrationFromTaps({ tapTimes: C80.map((t, i) => t + offs[i]), clickTimes: C80, latency: 0, config: CONFIG }), null); });
test('보정 클릭은 엇박과 헷갈리지 않을 만큼 느리다', () => assert.ok(30000 / CONFIG.calibration.bpm > CONFIG.calibration.validWindowMs && CONFIG.calibration.validWindowMs > CONFIG.calibration.maxOffsetMs));
test('그리기 박에는 보정값도 반영한다', () => { const m = { beatAt: (t) => t * 2 };
  assert.ok(near(heardBeat(m, 10, 0.05, 250), (10 - 0.05 - 0.25) * 2)); assert.ok(near(heardBeat(m, 10, 0.05), (10 - 0.05) * 2)); });
