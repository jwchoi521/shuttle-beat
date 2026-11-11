import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, teamOf, chooseUsReceiver } from '../src/core/match.js';
import { createRng } from '../src/core/rng.js';
import { CONFIG } from '../src/config.js';
import { play } from './helpers.js';

test('파트너는 연속 2번까지, 나는 55~68%', () => { const rng = createRng(5); let ps = 0, me = 0;
  for (let i = 0; i < 10000; i++) { const r = chooseUsReceiver({ rng, partnerStreak: ps, forced: false, config: CONFIG });
    if (r === 'partner') { ps++; assert.ok(ps <= 2); } else { ps = 0; me++; } }
  assert.ok(me / 10000 >= 0.55 && me / 10000 <= 0.68); });
test('찬스 강제는 항상 나', () => assert.equal(chooseUsReceiver({ rng: () => 0.99, partnerStreak: 0, forced: true, config: CONFIG }), 'me'));
test('복식: 끝까지 진행되고 우리 편 공의 50~70%를 내가 받는다', () => { let me = 0, all = 0;
  for (let seed = 1; seed <= 20; seed++) { const m = createMatch({ mode: 'doubles', seed }); m.start(0); play(m, s => (s.id % 5 === 0 ? 'miss' : 'perfect')); assert.ok(m.over);
    const us = m.shots.filter(s => teamOf(s.receiver) === 'us'); all += us.length; me += us.filter(s => s.receiver === 'me').length; }
  assert.ok(me / all >= 0.5 && me / all <= 0.7, String(me / all)); });
test('복식 상대 서브는 번갈아', () => { const m = createMatch({ mode: 'doubles', seed: 1 }); m.start(0); play(m, () => 'miss');
  assert.deepEqual(m.shots.filter(s => s.motion === 'serve').map(s => s.hitter), ['opp1', 'opp2', 'opp1', 'opp2', 'opp1']); });
test('복식 결정타는 내 연속 성공 6번 뒤에만', () => { for (let seed = 1; seed <= 5; seed++) { const m = createMatch({ mode: 'doubles', seed }); m.start(0); play(m, () => 'perfect');
  assert.ok(m.shots.filter(s => s.hitter === 'partner').every(s => !s.winner));
  for (const w of m.shots.filter(s => s.winner)) assert.ok(m.shots.filter(s => s.rally === w.rally && s.hitter === 'me' && s.motion !== 'serve' && s.hitBeat < w.hitBeat).length >= 6); } });
