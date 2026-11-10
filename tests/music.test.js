import { test } from 'node:test';
import assert from 'node:assert/strict';
import { musicEvents } from '../src/audio/music.js';

const flat = bpm => () => bpm;
test('한 마디 드럼', () => { const ev = musicEvents(0, 4, flat(90));
  assert.deepEqual(ev.filter(e => e.voice === 'kick').map(e => e.beat), [0, 2]); assert.deepEqual(ev.filter(e => e.voice === 'snare').map(e => e.beat), [1, 3]);
  assert.equal(ev.filter(e => e.voice === 'hat').length, 8); });
test('템포가 오르면 악기 층이 늘어난다', () => { const v = bpm => new Set(musicEvents(0, 4, flat(bpm)).map(e => e.voice));
  assert.ok(!v(90).has('chord') && !v(90).has('lead')); assert.ok(v(100).has('chord') && !v(100).has('lead')); assert.ok(v(115).has('lead')); });
test('범위는 [from, to)', () => { const ev = musicEvents(1.5, 3, flat(90)); assert.ok(ev.every(e => e.beat >= 1.5 && e.beat < 3)); assert.ok(ev.some(e => e.beat === 1.5)); });
test('구간을 나눠도 같은 결과', () => assert.deepEqual([...musicEvents(0, 2.3, flat(120)), ...musicEvents(2.3, 8, flat(120))], musicEvents(0, 8, flat(120))));
