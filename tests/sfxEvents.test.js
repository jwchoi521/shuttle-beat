import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sfxEvents } from '../src/audio/sfxEvents.js';
import { createMatch } from '../src/core/match.js';
import { createVoices } from '../src/audio/synth.js';
import { FLIGHTS } from '../src/core/motions.js';
import { hairpinConfig } from './helpers.js';

test('모든 공 종류에 신호음이 있다', () => {
  const fake = { sampleRate: 8, createBuffer: () => ({ getChannelData: () => new Float32Array(8) }) };
  const v = createVoices(fake, { music: null, sfx: null });
  for (const f of FLIGHTS) assert.equal(typeof v[`cue_${f}`], 'function', f); });
test('헤어핀: 상대가 칠 때 net 신호음과 바운스, 1박 뒤 반대발, 1.5박엔 발소리 없음(탭 소리)', () => {
  const m = createMatch({ seed: 1, config: hairpinConfig() }); m.start(0); m.resolvePlayer('perfect');
  const ev = sfxEvents(m, 13.5, 15.01, 'right'); const at = b => ev.filter(e => e.beat === b).map(e => e.sound).sort();
  assert.deepEqual(at(13.5), ['bounce', 'cue_net']); assert.deepEqual(at(14.5), ['stepLeft']); assert.deepEqual(at(15), []); });

// seed 1: 8박 opp1 서브 → 내 하이 클리어(hit 12)
const fresh = () => { const m = createMatch({ seed: 1 }); m.start(0); return m; };
test('상대 서브: 길게 신호음과 내 하이 클리어 박 소리', () => { const ev = sfxEvents(fresh(), 0, 12, 'right'); const at = b => ev.filter(e => e.beat === b).map(e => e.sound).sort();
  assert.deepEqual(at(8), ['bounce', 'cue_long']); assert.deepEqual(at(9), ['stepLeft']); assert.deepEqual(at(10), ['stepRight']); assert.deepEqual(at(11), ['whoosh']); });
test('왼손잡이는 발 소리가 바뀐다', () => { const ev = sfxEvents(fresh(), 9, 11, 'left'); assert.deepEqual(ev.map(e => e.sound), ['stepRight', 'stepLeft']); });
test('범위 밖 이벤트는 없다', () => assert.ok(sfxEvents(fresh(), 9, 10, 'right').every(e => e.beat >= 9 && e.beat < 10)));
test('득점 소리는 다음 박', () => { const m = fresh(); m.resolvePlayer('miss'); assert.ok(sfxEvents(m, 12, 14, 'right').some(e => e.beat === 13 && e.sound === 'pointThem')); });
