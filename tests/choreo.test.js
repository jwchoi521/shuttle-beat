import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, teamOf } from '../src/core/match.js';
import { MOTION_BEATS } from '../src/core/motions.js';
import { SPOT_X, spotForMotion } from '../src/render/layout.js';
import { actorState } from '../src/render/choreo.js';
import { play, hairpinConfig } from './helpers.js';

const games = () => [1, 2, 3].flatMap(seed => ['singles', 'doubles'].map(mode => { const m = createMatch({ mode, seed }); m.start(0); play(m, s => (s.id % 7 === 0 ? 'miss' : 'perfect')); return m; }));
const hpGames = () => [1, 0.5].flatMap(r => ['singles', 'doubles'].map(mode => { const m = createMatch({ mode, seed: 2, config: hairpinConfig({ hairpinRepeat: r }) }); m.start(0); play(m, s => (s.id % 7 === 0 ? 'miss' : 'perfect')); return m; }));

test('받는 사람은 hit 박에 자기 자리에 있다', () => { for (const m of [...games(), ...hpGames()]) for (const s of m.shots)
  assert.equal(actorState(s.receiver, s.receiveBeat, m).x, SPOT_X[teamOf(s.receiver)][spotForMotion(s.receiveMotion)]); });
test('헤어핀은 앞 자리에서 받는다', () => assert.equal(spotForMotion('hairpin'), 'front'));
test('복식 같은 팀은 겹치지 않는다', () => { for (const m of [...games(), ...hpGames()].filter(g => g.mode === 'doubles')) for (const s of m.shots) {
  const mate = { me: 'partner', partner: 'me', opp1: 'opp2', opp2: 'opp1' }[s.receiver];
  assert.ok(Math.abs(actorState(s.receiver, s.receiveBeat, m).x - actorState(mate, s.receiveBeat, m).x) >= 150); } });
test('컴퓨터는 hit 박에, 나는 탭 박에 스윙', () => { const m = games()[0]; const opp = m.shots.find(s => s.receiver === 'opp1'); const mine = m.shots.find(s => s.receiver === 'me');
  assert.equal(actorState('opp1', opp.receiveBeat, m).swingBeat, MOTION_BEATS[opp.receiveMotion]);
  const st = actorState('me', mine.receiveBeat, m, { swingBeats: new Map([[mine.id, mine.receiveBeat - 0.05]]) });
  assert.ok(Math.abs(st.swingBeat - (MOTION_BEATS[mine.receiveMotion] - 0.05)) < 1e-9); });
