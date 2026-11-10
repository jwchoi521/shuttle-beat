import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOTION_BEATS, receiveMotionFor, flightsFrom, stepLabels, footName, footSide, footSteps, bannerText } from '../src/core/motions.js';

test('공 → 받는 동작', () => assert.deepEqual(['long', 'mid', 'short', 'smashDown', 'pushDown'].map(receiveMotionFor), ['highClear', 'smash', 'push', 'underClear', 'underClear']));
test('보내는 동작 → 공', () => { assert.deepEqual(flightsFrom('highClear'), ['long', 'mid', 'short']); assert.deepEqual(flightsFrom('underClear'), ['long']);
  assert.deepEqual(flightsFrom('serve'), ['long']); assert.deepEqual(flightsFrom('smash'), ['smashDown']); assert.deepEqual(flightsFrom('push'), ['pushDown']); });
test('박 수', () => assert.deepEqual(MOTION_BEATS, { highClear: 4, smash: 4, underClear: 2, push: 2 }));
test('오른손잡이 안내', () => {
  assert.deepEqual(stepLabels('highClear', 'right'), ['바운스', '왼발', '오른발', '내리기', 'HIT']);
  assert.deepEqual(stepLabels('smash', 'right'), ['바운스', '왼발', '오른발', '점프', 'HIT']);
  assert.deepEqual(stepLabels('underClear', 'right'), ['바운스', '왼발·팔 뻗기', 'HIT']);
  assert.deepEqual(stepLabels('push', 'right'), ['바운스', '왼발·라켓 들기', 'HIT']); });
test('왼손잡이는 발이 바뀐다', () => {
  assert.deepEqual(stepLabels('highClear', 'left'), ['바운스', '오른발', '왼발', '내리기', 'HIT']);
  assert.deepEqual(stepLabels('push', 'left'), ['바운스', '오른발·라켓 들기', 'HIT']);
  assert.equal(footName('racket', 'left'), '왼발'); assert.equal(footSide('other', 'right'), 'left'); });
test('발 딛는 박', () => { for (const m of ['highClear', 'smash', 'underClear', 'push']) assert.deepEqual(footSteps(m), [{ beat: 1, foot: 'other' }, { beat: 2, foot: 'racket' }]); });
test('배너', () => { assert.equal(bannerText('underClear', 'back'), '언더 클리어 (백핸드)!'); assert.equal(bannerText('underClear', 'fore'), '언더 클리어 (포핸드)!'); assert.equal(bannerText('smash', null), '스매시!'); });
