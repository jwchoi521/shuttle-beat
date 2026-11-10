import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createScheduler } from '../src/audio/scheduler.js';
import { TempoMap } from '../src/core/tempoMap.js';

// 60BPM이면 1박 = 1초
function rig(beats) { const played = [], nodes = []; let t = 0; const tempoMap = new TempoMap({ beat: 0, time: 0, bpm: 60 });
  const s = createScheduler({ tempoMap, now: () => t, lookaheadSec: 0.12, collect: (a, b) => beats.filter(x => x >= a && x < b).map(beat => ({ beat })),
    play: (e, time) => { played.push(e.beat); const n = { time, stopped: false, stop() { this.stopped = true; } }; nodes.push(n); return [n]; } });
  return { s, played, nodes, setNow: v => { t = v; } }; }
test('미리보기 범위 안의 이벤트를 한 번씩', () => { const r = rig([0, 0.1, 0.5]); r.s.tick(); assert.deepEqual(r.played, [0, 0.1]); r.s.tick(); assert.equal(r.played.length, 2);
  r.setNow(0.45); r.s.tick(); assert.deepEqual(r.played, [0, 0.1, 0.5]); });
test('cancelAfter는 그 뒤 예약만 멈춘다', () => { const r = rig([0, 0.1]); r.s.tick(); r.s.cancelAfter(0.05); assert.deepEqual(r.nodes.map(n => n.stopped), [false, true]); });
test('seek하면 그 박부터 다시 예약', () => { const r = rig([0, 0.1]); r.s.tick(); r.s.seek(0); r.s.tick(); assert.equal(r.played.length, 4); });
