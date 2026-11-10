import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sfxEvents } from '../src/audio/sfxEvents.js';
import { createMatch } from '../src/core/match.js';

// seed 1: 8박 opp1 서브 → 내 하이 클리어(hit 12)
const fresh = () => { const m = createMatch({ seed: 1 }); m.start(0); return m; };
test('상대 서브: 길게 신호음과 내 하이 클리어 박 소리', () => { const ev = sfxEvents(fresh(), 0, 12, 'right'); const at = b => ev.filter(e => e.beat === b).map(e => e.sound).sort();
  assert.deepEqual(at(8), ['bounce', 'cue_long']); assert.deepEqual(at(9), ['stepLeft']); assert.deepEqual(at(10), ['stepRight']); assert.deepEqual(at(11), ['whoosh']); });
test('왼손잡이는 발 소리가 바뀐다', () => { const ev = sfxEvents(fresh(), 9, 11, 'left'); assert.deepEqual(ev.map(e => e.sound), ['stepRight', 'stepLeft']); });
test('범위 밖 이벤트는 없다', () => assert.ok(sfxEvents(fresh(), 9, 10, 'right').every(e => e.beat >= 9 && e.beat < 10)));
test('득점 소리는 다음 박', () => { const m = fresh(); m.resolvePlayer('miss'); assert.ok(sfxEvents(m, 12, 14, 'right').some(e => e.beat === 13 && e.sound === 'pointThem')); });
