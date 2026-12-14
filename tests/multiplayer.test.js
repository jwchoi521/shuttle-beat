import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, teamOf } from '../src/core/match.js';
import { CONFIG } from '../src/config.js';
import { MOTION_BEATS, receiveMotionFor } from '../src/core/motions.js';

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

// 랠리 i가 시작할 때 앞선 팀의 점수(템포 기준)
function highAt(m, i) {
  const c = { us: 0, them: 0 };
  for (const p of m.points.slice(0, i)) c[p.team]++;
  return Math.max(c.us, c.them);
}

// 랠리마다 템포 이벤트를 모은다(첫 이벤트는 랠리 시작 기준 템포). high는 그 랠리 시작 때 앞선 팀의 점수.
function tempoByRally(m) {
  const serves = m.shots.filter((s) => s.motion === 'serve');
  return serves.map((sv, i) => {
    const from = i === 0 ? 0 : sv.hitBeat - CONFIG.flow.beatsPerBar;
    const to = serves[i + 1] ? serves[i + 1].hitBeat - CONFIG.flow.beatsPerBar : Infinity;
    return { high: highAt(m, i), bpms: m.tempoEvents.filter((e) => e.beat >= from && e.beat < to).map((e) => e.bpm) };
  });
}

test('사람끼리: 타격마다 빨라지는 폭은 앞선 팀 점수마다 커지다가 최대 4BPM에서 멈추고, 최고 템포 상한도 앞선 팀 점수마다 오른다', () => {
  const t = { ...CONFIG.tempo, maxBpm: 300, versus: { ...CONFIG.tempo.versus, maxBpm: 110, maxBpmPerPoint: 4 } };
  const config = { ...CONFIG, tempo: t };
  let raised = false;
  let capped = false;
  for (let seed = 1; seed <= 4; seed++) {
    const m = createMatch({ seed, humans: ['me', 'opp1'], config }); m.start(0);
    playAll(m, (s) => (s.power ? 'good' : 'perfect'));
    for (const { high, bpms } of tempoByRally(m)) {
      const cap = t.versus.maxBpm + t.versus.maxBpmPerPoint * high;
      assert.ok(bpms.every((b) => b <= cap), `cap ${cap}: ${bpms}`);
      const step = Math.min(t.versus.maxPerHitBpm, t.perHitBpm + t.perHitPerPointBpm * high);
      for (let i = 1; i < bpms.length; i++) if (bpms[i] < cap) assert.ok(Math.abs(bpms[i] - bpms[i - 1] - step) < 1e-9, `high ${high}: ${bpms}`);
      if (high >= 3) capped = true;
      if (bpms.some((b) => b > t.versus.maxBpm)) raised = true;
    }
  }
  assert.ok(raised);
  assert.ok(capped); // 앞선 팀 3점부터는 2 + 0.8 × 3 = 4.4지만 4로 제한되는 랠리까지 확인
  assert.equal(t.versus.maxPerHitBpm, 4);
});

test('사람끼리도 최고 템포는 180(점수가 나도 오르지 않음)', () => {
  for (let seed = 1; seed <= 4; seed++) {
    const m = createMatch({ seed, humans: ['me', 'opp1'] }); m.start(0);
    playAll(m, (s) => (s.power ? 'good' : s.id % 37 === 0 ? 'miss' : 'perfect'));
    assert.ok(m.tempoEvents.every((e) => e.bpm <= 180), `seed ${seed}: ${Math.max(...m.tempoEvents.map((e) => e.bpm))}`);
  }
});

test('컴퓨터 상대: 앞선 팀 점수가 날수록 타격마다 빨라지는 폭이 커지고, 상한은 혼자 하기 최고 템포(사람끼리 상한과 따로)', () => {
  const t = { ...CONFIG.tempo, maxBpm: 200, versus: { ...CONFIG.tempo.versus, maxBpm: 95 } };
  const m = createMatch({ seed: 2, config: { ...CONFIG, tempo: t } }); m.start(0);
  playAll(m, (s) => (s.id % 9 === 0 ? 'miss' : 'perfect'));
  const rallies = tempoByRally(m);
  assert.ok(m.tempoEvents.every((e) => e.bpm <= t.maxBpm));
  assert.ok(m.tempoEvents.some((e) => e.bpm > t.versus.maxBpm));
  const later = rallies.find((r) => r.high > 0 && r.bpms.length > 2 && r.bpms[2] < t.maxBpm);
  assert.ok(later);
  assert.ok(Math.abs(later.bpms[2] - later.bpms[1] - (t.perHitBpm + t.perHitPerPointBpm * later.high)) < 1e-9);
});

test('사람끼리: 다른 사람 화면이 미리 그린 공(완벽 가정)이, 완벽이든 좋아든 실제 공과 같다', () => {
  let checked = 0;
  for (let seed = 1; seed <= 40; seed++) {
    for (const mode of ['singles', 'doubles']) {
      const m = createMatch({ seed, mode, humans: mode === 'singles' ? ['me', 'opp1'] : ['me', 'opp1', 'partner', 'opp2'] }); m.start(0);
      let k = seed;
      for (let i = 0; i < 400 && !m.over; i++) {
        const s = m.pendingShot();
        const planned = s.next;
        k = (k * 1103515245 + 12345) % 2147483648;
        const res = s.power ? 'perfect' : (k >> 16) % 10 < 4 ? 'good' : 'perfect';
        m.resolvePlayer(res, s.receiver);
        const real = m.shots[m.shots.indexOf(s) + 1];
        assert.deepEqual([real.flight, real.receiver, real.receiveBeat], [planned.flight, planned.receiver, s.receiveBeat + MOTION_BEATS[real.receiveMotion]]);
        assert.equal(real.receiveMotion, receiveMotionFor(planned.flight));
        checked++;
      }
    }
  }
  assert.ok(checked > 1000);
});

test('사람끼리: 찬스 공격을 좋아로 치면 같은 공이 보통 스매시·푸쉬로 가고 찬스는 사라진다', () => {
  let checked = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const m = createMatch({ seed, humans: ['me', 'opp1'] }); m.start(0);
    let p = m.pendingShot();
    for (let i = 0; i < 300 && !p.next.power; i++) { m.resolvePlayer('perfect', p.receiver); p = m.pendingShot(); }
    if (!p.next.power) continue;
    const planned = p.next.flight;
    m.resolvePlayer('good', p.receiver);
    const atk = m.pendingShot();
    assert.equal(atk.flight, planned);
    assert.equal(atk.power, false);
    assert.equal(atk.winner, false);
    assert.equal(m.chanceOf(teamOf(atk.hitter)), false);
    checked++;
  }
  assert.ok(checked > 3);
});

test('랠리 시작 템포는 앞선 팀 점수 기준: 혼자 하기는 1점마다 20BPM, 사람끼리는 10BPM', () => {
  const starts = (m) => tempoByRally(m).map((r) => [r.high, r.bpms[0]]);
  // 앞선 팀이 실패해서 점수가 번갈아 난다(같으면 계속 친다, 강타는 못 막음)
  const alternate = (m) => (s) => {
    const mine = teamOf(s.receiver), other = mine === 'us' ? 'them' : 'us';
    if (m.score[mine] > m.score[other]) return 'miss';
    return s.power ? 'good' : 'perfect';
  };
  const solo = createMatch({ seed: 4 }); solo.start(0);
  playAll(solo, (s) => (s.receiver === 'me' && solo.score.us > solo.score.them ? 'miss' : 'perfect'));
  for (const [high, bpm] of starts(solo)) assert.equal(bpm, 90 + 20 * high);
  const vs = createMatch({ seed: 4, humans: ['me', 'opp1'] }); vs.start(0);
  playAll(vs, alternate(vs));
  for (const [high, bpm] of starts(vs)) assert.equal(bpm, 90 + 10 * high);
  // 두 팀이 번갈아 득점한 경기라야 '합'과 '앞선 팀'이 갈린다
  assert.ok(starts(solo).some(([high], i) => high < i) && starts(vs).some(([high], i) => high < i));
});
