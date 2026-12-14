import { test } from 'node:test';
import assert from 'node:assert/strict';
import { musicEvents, musicPhaseAt } from '../src/audio/music.js';
import { createMatch } from '../src/core/match.js';
import { hairpinConfig } from './helpers.js';

const flat = bpm => () => bpm;
test('한 마디 드럼', () => { const ev = musicEvents(0, 4, flat(90));
  assert.deepEqual(ev.filter(e => e.voice === 'kick').map(e => e.beat), [0, 2]); assert.deepEqual(ev.filter(e => e.voice === 'snare').map(e => e.beat), [1, 3]);
  assert.equal(ev.filter(e => e.voice === 'hat').length, 8); });
test('템포가 오르면 악기 층이 늘어난다', () => { const v = bpm => new Set(musicEvents(0, 4, flat(bpm)).map(e => e.voice));
  assert.ok(!v(90).has('chord') && !v(90).has('lead')); assert.ok(v(100).has('chord') && !v(100).has('lead')); assert.ok(v(115).has('lead')); });
test('범위는 [from, to)', () => { const ev = musicEvents(1.5, 3, flat(90)); assert.ok(ev.every(e => e.beat >= 1.5 && e.beat < 3)); assert.ok(ev.some(e => e.beat === 1.5)); });
test('구간을 나눠도 같은 결과', () => assert.deepEqual([...musicEvents(0, 2.3, flat(120)), ...musicEvents(2.3, 8, flat(120))], musicEvents(0, 8, flat(120))));

test('음악 위상: 헤어핀 HIT 박부터 반 박, 다음 헤어핀(정수 박)에서 제자리', () => {
  const m = createMatch({ seed: 1, config: hairpinConfig() }); m.start(0);
  for (let i = 0; i < 3; i++) m.resolvePlayer('perfect', m.pendingShot().receiver);
  const ph = (b) => musicPhaseAt(m.shots, b);
  assert.equal(musicPhaseAt([], 5), 0);
  assert.equal(ph(13), 0); assert.equal(ph(13.5), 0.5); assert.equal(ph(14.9), 0.5); assert.equal(ph(15), 0); assert.equal(ph(16.5), 0.5);
});

test('음악 위상: 헤어핀 뒤 실점하면 다음 서브에서 제자리', () => {
  const m = createMatch({ seed: 1, config: hairpinConfig() }); m.start(0);
  for (let i = 0; i < 3; i++) m.resolvePlayer('perfect', m.pendingShot().receiver);
  m.resolvePlayer('miss', m.pendingShot().receiver);
  const serve = m.pendingShot().hitBeat;
  assert.equal(musicPhaseAt(m.shots, 17), 0.5); assert.equal(musicPhaseAt(m.shots, serve), 0); assert.equal(serve % 4, 0);
});

test('위상 0.5 구간은 음악이 반 박 밀려 킥·스네어가 x.5 박에 온다(바뀌는 곳에서 8분음표 하나 반복)', () => {
  const ev = musicEvents(12, 18, flat(90), (b) => (b >= 13.5 ? 0.5 : 0));
  assert.deepEqual(ev.filter(e => e.voice === 'kick').map(e => e.beat), [12, 14.5, 16.5]);
  assert.deepEqual(ev.filter(e => e.voice === 'snare').map(e => e.beat), [13, 13.5, 15.5, 17.5]);
  assert.equal(ev.filter(e => e.voice === 'hat').length, 12);
});
