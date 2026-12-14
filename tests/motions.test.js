import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOTION_BEATS, FLIGHTS, receiveMotionFor, flightsFrom, stepLabels, stepBeats, footName, footSide, footSteps, bannerText } from '../src/core/motions.js';

test('공 → 받는 동작', () => assert.deepEqual(['long', 'mid', 'short', 'smashDown', 'pushDown'].map(receiveMotionFor), ['highClear', 'smash', 'push', 'underClear', 'underClear']));
test('보내는 동작 → 공', () => { assert.deepEqual(flightsFrom('highClear'), ['long', 'mid', 'short', 'drop']); assert.deepEqual(flightsFrom('underClear'), ['long']);
  assert.deepEqual(flightsFrom('serve'), ['long']); assert.deepEqual(flightsFrom('smash'), ['smashDown']); assert.deepEqual(flightsFrom('push'), ['pushDown']); });
test('박 수', () => assert.deepEqual(MOTION_BEATS, { highClear: 4, smash: 4, underClear: 2, push: 2, hairpin: 1.5 }));
test('헤어핀 공 흐름', () => {
  assert.deepEqual(['drop', 'net', 'netLift'].map(receiveMotionFor), ['hairpin', 'hairpin', 'underClear']);
  assert.deepEqual(flightsFrom('hairpin'), ['net', 'netLift']);
  assert.deepEqual([...FLIGHTS].sort(), ['drop', 'long', 'mid', 'net', 'netLift', 'pushDown', 'short', 'smashDown']); });
test('헤어핀 안내와 발', () => {
  assert.deepEqual(stepLabels('hairpin', 'right'), ['바운스', '왼발·각도', 'HIT']);
  assert.deepEqual(stepLabels('hairpin', 'left'), ['바운스', '오른발·각도', 'HIT']);
  assert.deepEqual(footSteps('hairpin'), [{ beat: 1, foot: 'other' }, { beat: 1.5, foot: 'racket' }]);
  assert.equal(bannerText('hairpin'), '헤어핀!'); });
test('안내 칸 박', () => {
  assert.deepEqual(stepBeats('highClear'), [0, 1, 2, 3, 4]); assert.deepEqual(stepBeats('push'), [0, 1, 2]);
  assert.deepEqual(stepBeats('hairpin'), [0, 1, 1.5]);
  for (const m of Object.keys(MOTION_BEATS)) { assert.equal(stepBeats(m).length, stepLabels(m, 'right').length); assert.equal(stepBeats(m).at(-1), MOTION_BEATS[m]); } });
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
test('배너: 언더 클리어도 포핸드·백핸드 구분 없이 동작 이름만', () => { assert.equal(bannerText('underClear'), '언더 클리어!'); assert.equal(bannerText('smash'), '스매시!'); assert.equal(bannerText('highClear'), '하이 클리어!'); });
