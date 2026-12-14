import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from '../src/core/match.js';
import { perspective, perspectiveMap } from '../src/core/perspective.js';
import { hairpinConfig } from './helpers.js';

test('미리 그린 헤어핀 공(projected)의 박은 실제 공과 같다', () => {
  const m = createMatch({ seed: 1, config: hairpinConfig(), humans: ['me', 'opp1'] }); m.start(0); m.resolvePlayer('perfect', 'me');
  const proj = perspective(m, 'me').shots.at(-1);
  assert.equal(proj.projected, true); assert.equal(proj.receiveBeat, 15);
  m.resolvePlayer('perfect', 'opp1'); assert.equal(m.shots.at(-1).receiveBeat, proj.receiveBeat); });

test('자리 바꾸기 표: 보는 사람이 me, 같은 팀이 partner, 상대 팀이 opp1·opp2', () => {
  assert.deepEqual(perspectiveMap('me'), { ids: { me: 'me', partner: 'partner', opp1: 'opp1', opp2: 'opp2' }, teams: { us: 'us', them: 'them' } });
  assert.deepEqual(perspectiveMap('opp2').ids, { opp2: 'me', opp1: 'partner', me: 'opp1', partner: 'opp2' });
  assert.deepEqual(perspectiveMap('partner').ids, { partner: 'me', me: 'partner', opp1: 'opp1', opp2: 'opp2' });
  assert.deepEqual(perspectiveMap('opp1').teams, { them: 'us', us: 'them' });
});

test('상대 자리(opp1)에서 보면 내 공이 me로, 점수가 뒤집혀 보인다', () => {
  const m = createMatch({ seed: 1, humans: ['me', 'opp1'] }); m.start(0);
  const v = perspective(m, 'opp1');
  assert.equal(v.pendingShot(), null);
  m.resolvePlayer('good', 'me');
  const p = v.pendingShot();
  assert.equal(p.receiver, 'me');
  assert.equal(p.hitter, 'opp1');
  assert.equal(p.team, 'them');
  assert.equal(v.resolvePlayer('miss'), true);
  assert.deepEqual(m.score, { us: 1, them: 0 });
  assert.deepEqual(v.score, { us: 0, them: 1 });
  assert.deepEqual(v.scoreAt(1000), { us: 0, them: 1 });
  assert.equal(v.points[0].team, 'them');
  assert.equal(v.stats.highClear.miss, 1);
});

test('다른 사람이 칠 차례면 그 사람이 돌려칠 공을 미리 보여 준다(소리·안내를 제때 내려고)', () => {
  const m = createMatch({ seed: 1, humans: ['me', 'opp1'] }); m.start(0);
  const mine = perspective(m, 'me');
  const theirs = perspective(m, 'opp1');
  const pend = m.pendingShot();
  assert.equal(pend.receiver, 'me');
  assert.equal(mine.shots.length, m.shots.length);
  assert.equal(theirs.shots.length, m.shots.length + 1);
  const proj = theirs.shots.at(-1);
  assert.equal(proj.projected, true);
  assert.equal(proj.hitBeat, pend.receiveBeat);
  assert.equal(proj.flight, pend.next.flight);
  assert.equal(proj.receiver, 'me');
  m.resolvePlayer('good', 'me');
  const real = theirs.shots[pend.id];
  assert.equal(real.projected, undefined);
  assert.equal(real.flight, proj.flight);
  assert.equal(theirs.shots[pend.id - 1].result, 'good');
});

test('찬스·연속 기록은 보는 사람 팀 것만', () => {
  const m = createMatch({ seed: 2, humans: ['me', 'opp1'] }); m.start(0);
  for (let i = 0; i < 400 && !m.over; i++) { const s = m.pendingShot(); m.resolvePlayer(s.power ? 'good' : 'perfect', s.receiver); }
  assert.equal(m.over, true);
  const us = perspective(m, 'me'), them = perspective(m, 'opp1');
  assert.ok(us.chanceEvents.every((c) => c.team === 'us'));
  assert.ok(them.chanceEvents.every((c) => c.team === 'us'));
  assert.equal(us.chanceEvents.length + them.chanceEvents.length, m.chanceEvents.length);
  assert.equal(them.winner, m.winner === 'us' ? 'them' : 'us');
});

test('온라인에서 내가 친 공은 서버 확인 전에도 바로 넘어가는 모습으로 그린다(판정별로 실제와 같은 공)', async () => {
  const { returnPlanFor } = await import('../src/core/match.js');
  for (const result of ['perfect', 'good']) {
    for (let seed = 1; seed <= 6; seed++) {
      const m = createMatch({ seed, humans: ['me', 'opp1'] }); m.start(0);
      // 몇 번 주고받은 뒤의 내 차례에서 확인
      for (let i = 0; i < 6; i++) { const s = m.pendingShot(); m.resolvePlayer('perfect', s.receiver); }
      while (m.pendingShot().receiver !== 'me') { const s = m.pendingShot(); m.resolvePlayer('perfect', s.receiver); }
      const pend = m.pendingShot();
      const local = new Map([[pend.id, result]]);
      const v = perspective(m, 'me', { localResult: (id) => local.get(id) });
      const proj = v.shots.at(-1);
      assert.equal(proj.projected, true);
      assert.equal(proj.hitBeat, pend.receiveBeat);
      const plan = returnPlanFor(pend, result, m.config);
      assert.equal(proj.flight, plan.flight);
      m.resolvePlayer(result, 'me');
      const real = m.shots[m.shots.indexOf(pend) + 1];
      assert.deepEqual([real.flight, real.receiver, real.winner], [proj.flight, 'opp1', proj.winner]);
    }
  }
});

test('실패로 보낸 공은 미리 넘기지 않는다', () => {
  const m = createMatch({ seed: 1, humans: ['me', 'opp1'] }); m.start(0);
  const pend = m.pendingShot();
  const v = perspective(m, 'me', { localResult: () => 'miss' });
  assert.equal(v.shots.length, m.shots.length);
  assert.equal(v.shots.at(-1).id, pend.id);
});

test('강타를 좋아로 치면 못 막으니 미리 넘기지 않는다', () => {
  const m = createMatch({ seed: 1, humans: ['me', 'opp1'] }); m.start(0);
  let p = m.pendingShot();
  while (!(p.power && p.receiver === 'me')) { m.resolvePlayer(p.power ? 'good' : 'perfect', p.receiver); p = m.pendingShot(); }
  const good = perspective(m, 'me', { localResult: () => 'good' });
  assert.equal(good.shots.at(-1).id, p.id);
  assert.equal(good.shots.at(-1).power, true);
  const perfect = perspective(m, 'me', { localResult: () => 'perfect' });
  assert.equal(perfect.shots.at(-1).projected, true);
});
