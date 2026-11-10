import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TempoMap, syncTempo } from '../src/core/tempoMap.js';

test('기본 변환', () => { const m = new TempoMap({ beat: 0, time: 10, bpm: 120 });
  assert.equal(m.timeAt(0), 10); assert.equal(m.timeAt(4), 12); assert.equal(m.beatAt(12), 4); assert.equal(m.bpmAt(3), 120); assert.equal(m.timeAt(-1), 9.5); });
test('템포 변경은 그 박부터', () => { const m = new TempoMap({ beat: 0, time: 10, bpm: 120 }); m.setTempo(4, 60);
  assert.equal(m.timeAt(2), 11); assert.equal(m.timeAt(5), 13); assert.equal(m.beatAt(13), 5); assert.equal(m.bpmAt(3.99), 120); assert.equal(m.bpmAt(4), 60); });
test('앞 구간에 넣으면 RangeError, 같은 박이면 교체', () => { const m = new TempoMap({ beat: 0, time: 0, bpm: 120 }); m.setTempo(4, 60);
  assert.throws(() => m.setTempo(3, 90), RangeError); m.setTempo(4, 120); assert.equal(m.timeAt(6), 3); });
test('shift는 모든 시각을 옮기고 템포는 그대로', () => { const m = new TempoMap({ beat: 0, time: 0, bpm: 120 }); m.setTempo(4, 60); m.shift(2);
  assert.equal(m.timeAt(0), 2); assert.equal(m.timeAt(5), 5); assert.equal(m.bpmAt(5), 60); assert.equal(m.beatAt(5), 5); });
test('syncTempo는 새 이벤트만 적용', () => { const m = new TempoMap({ beat: 0, time: 0, bpm: 90 }); const ev = [{ beat: 0, bpm: 90 }, { beat: 4, bpm: 60 }];
  assert.equal(syncTempo(m, ev, 0), 2); assert.equal(m.bpmAt(4), 60); ev.push({ beat: 8, bpm: 120 }); assert.equal(syncTempo(m, ev, 2), 3); assert.equal(m.bpmAt(9), 120); });
