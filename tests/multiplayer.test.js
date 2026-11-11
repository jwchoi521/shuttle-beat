import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, teamOf } from '../src/core/match.js';

// 여러 사람: 대기 공의 받는 사람이 판정을 넣는다.
function playAll(m, policy, max = 3000) {
  for (let i = 0; i < max && !m.over; i++) {
    const s = m.pendingShot();
    if (!s) throw new Error('no pending shot');
    m.resolvePlayer(policy(s), s.receiver);
  }
  if (!m.over) throw new Error('match did not end');
}

test('사람 두 명 단식: 대기 공이 번갈아 오고, 받는 사람만 판정할 수 있다', () => {
  const m = createMatch({ seed: 1, humans: ['me', 'opp1'] }); m.start(0);
  assert.equal(m.pendingShot().receiver, 'me');
  assert.equal(m.pendingShot('opp1'), null);
  assert.equal(m.resolvePlayer('good', 'opp1'), false);
  assert.equal(m.resolvePlayer('good', 'me'), true);
  const p = m.pendingShot();
  assert.equal(p.receiver, 'opp1');
  assert.equal(m.pendingShot('me'), null);
  m.resolvePlayer('miss', 'opp1');
  assert.deepEqual(m.score, { us: 1, them: 0 });
  assert.equal(m.points[0].reason, 'miss');
});

test('모든 공은 돌려칠 때의 계획(next)을 미리 갖고, 실제 다음 공이 그 계획대로 나온다', () => {
  const m = createMatch({ seed: 3, mode: 'doubles', humans: ['me', 'opp2'] }); m.start(0);
  playAll(m, (s) => (s.id % 7 === 0 ? 'miss' : 'perfect'));
  for (let i = 0; i < m.shots.length - 1; i++) {
    const s = m.shots[i], n = m.shots[i + 1];
    if (s.winner) { assert.equal(s.next, null); continue; } // 결정타는 상대가 못 받으니 돌려칠 계획이 없다
    assert.ok(s.next && s.next.flight && s.next.receiver);
    if (n.rally === s.rally) assert.deepEqual([n.flight, n.receiver, n.winner], [s.next.flight, s.next.receiver, s.next.winner]);
  }
});

// 강타를 '좋아'로 받으면 공격 쪽 점수, 나머지는 완벽
const blockGood = (s) => (s.power ? 'good' : 'perfect');

test('사람끼리: 완벽 6번이면 찬스, 찬스의 스매시·푸쉬는 결정타가 아니라 강타(완벽으로만 받음)', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const m = createMatch({ seed, humans: ['me', 'opp1'] }); m.start(0);
    playAll(m, blockGood);
    assert.ok(m.shots.every((s) => !s.winner));
    assert.ok(m.points.every((p) => p.reason === 'power'));
    const powers = m.shots.filter((s) => s.power);
    assert.ok(powers.length >= m.points.length);
    for (const w of powers) {
      const team = teamOf(w.hitter);
      const before = m.shots.filter((s) => s.rally === w.rally && s.motion !== 'serve' && teamOf(s.hitter) === team && s.hitBeat < w.hitBeat);
      assert.ok(before.length >= 6);
      assert.ok(['smash', 'push'].includes(w.motion));
      assert.equal(w.result, 'miss'); // '좋아'로는 못 막는다
    }
  }
});

test('강타를 완벽으로 받으면 짧게 떠서 다시 공격당하고, 찬스는 한 번 쓰면 사라진다', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const m = createMatch({ seed, humans: ['me', 'opp1'] }); m.start(0);
    let p = m.pendingShot();
    while (!p.power) { m.resolvePlayer('perfect', p.receiver); p = m.pendingShot(); }
    const attackers = teamOf(p.hitter);
    assert.equal(m.chanceOf(attackers), false);
    assert.equal(m.resolvePlayer('perfect', p.receiver), true);
    assert.equal(m.points.length, 0);
    const back = m.pendingShot();
    assert.equal(back.hitter, p.receiver);
    assert.ok(['mid', 'short'].includes(back.flight));
    assert.equal(back.power, false);
  }
});

test('사람 + 컴퓨터 복식: 찬스 공을 컴퓨터가 받으면 결정타, 사람이 받으면 강타', () => {
  let winners = 0, powers = 0;
  for (let seed = 1; seed <= 8; seed++) {
    const m = createMatch({ seed, mode: 'doubles', humans: ['me', 'opp1'] }); m.start(0);
    playAll(m, blockGood);
    for (const s of m.shots.filter((x) => x.winner || x.power)) {
      assert.equal(s.power, m.humans.has(s.receiver));
      assert.equal(s.winner, !m.humans.has(s.receiver));
      if (s.winner) winners++; else powers++;
    }
  }
  assert.ok(winners > 0 && powers > 0);
});

test('사람 넷 복식: 한 랠리 안에서 같은 팀 한 사람이 연속 3번 받지 않고 끝까지 진행', () => {
  for (let seed = 1; seed <= 5; seed++) {
    const m = createMatch({ seed, mode: 'doubles', humans: ['me', 'partner', 'opp1', 'opp2'] }); m.start(0);
    playAll(m, (s) => (s.id % 9 === 0 ? 'miss' : 'perfect'));
    for (const [team, rally] of ['us', 'them'].flatMap((t) => [...new Set(m.shots.map((s) => s.rally))].map((r) => [t, r]))) {
      let last = null, run = 0;
      for (const s of m.shots.filter((x) => x.rally === rally && teamOf(x.receiver) === team)) {
        run = s.receiver === last ? run + 1 : 1; last = s.receiver;
        assert.ok(run <= 2, `${team} ${s.receiver} x${run}`);
      }
    }
  }
});

test('공에는 포핸드·백핸드 구분이 없다', () => {
  const m = createMatch({ seed: 3, mode: 'doubles', humans: ['me', 'opp1'] }); m.start(0);
  playAll(m, (s) => (s.id % 7 === 0 ? 'miss' : 'perfect'));
  assert.ok(m.shots.every((s) => !('side' in s) && !('side' in (s.next ?? {}))));
});

test('실패는 받는 사람 상대 팀 득점, 기록은 사람마다', () => {
  const m = createMatch({ seed: 2, humans: ['me', 'opp1'] }); m.start(0);
  m.resolvePlayer('perfect', 'me');
  m.resolvePlayer('miss', 'opp1');
  assert.deepEqual(m.score, { us: 1, them: 0 });
  assert.equal(m.statsBy.me.highClear.perfect, 1);
  assert.equal(m.statsBy.opp1.highClear.miss, 1);
  assert.equal(m.stats, m.statsBy.me);
});

test('steer로 하이 클리어의 공 종류를 정할 수 있다(튜토리얼용)', () => {
  const m = createMatch({ seed: 4, steer: ({ team }) => (team === 'them' ? 'short' : 'long') }); m.start(0);
  m.resolvePlayer('good');
  const s = m.pendingShot();
  assert.equal(s.flight, 'short');
  assert.equal(s.receiveMotion, 'push');
});
