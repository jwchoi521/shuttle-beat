import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, teamOf } from '../src/core/match.js';
import { MOTION_BEATS } from '../src/core/motions.js';
import { CONFIG } from '../src/config.js';
import { play, hairpinConfig } from './helpers.js';

const hp = (shots) => { const m = createMatch({ seed: 1, config: hairpinConfig(shots) }); m.start(0); m.resolvePlayer('perfect'); return m; };
test('헤어핀 HIT는 상대 타격 1.5박 뒤, 헤어핀끼리 1.5박 간격', () => {
  const m = hp(); const drop = m.shots[1], p = m.pendingShot();
  assert.deepEqual([drop.flight, drop.receiveMotion, drop.hitBeat, drop.receiveBeat], ['drop', 'hairpin', 12, 13.5]);
  assert.deepEqual([p.flight, p.receiveMotion, p.hitBeat, p.receiveBeat], ['net', 'hairpin', 13.5, 15]);
  m.resolvePlayer('perfect'); assert.equal(m.pendingShot().receiveBeat, 18); });
test('헤어핀을 언더 클리어로 들어 올리면 길이 그대로, 랠리는 반박 밀린 채 이어진다', () => {
  const m = hp({ hairpinRepeat: 0 }); const p = m.pendingShot();
  assert.deepEqual([p.flight, p.receiveMotion, p.receiveBeat], ['netLift', 'underClear', 15.5]);
  m.resolvePlayer('perfect'); assert.equal(m.pendingShot().receiveBeat, 21); });
test('혼자 할 때 헤어핀을 좋아로 치면 떠서 상대가 푸쉬', () => {
  const m = hp(); const p = m.pendingShot(); m.resolvePlayer('good');
  const weak = m.shots[m.shots.indexOf(p) + 1];
  assert.deepEqual([weak.flight, weak.receiveMotion, weak.receiveBeat], ['short', 'push', 17]);
  assert.equal(m.pendingShot().receiveMotion, 'underClear'); });
test('사람끼리는 헤어핀을 좋아로 쳐도 공이 바뀌지 않는다', () => {
  const m = createMatch({ seed: 1, config: hairpinConfig(), humans: ['me', 'opp1'] }); m.start(0);
  m.resolvePlayer('perfect', 'me'); m.resolvePlayer('good', 'opp1'); assert.equal(m.pendingShot().flight, 'net'); });
test('기본 설정: 하이 클리어가 가끔 네트 앞으로, 헤어핀은 net/netLift 둘 다 나온다', () => {
  const flights = new Set(); let drops = 0;
  for (let seed = 1; seed <= 20; seed++) { const m = createMatch({ seed }); m.start(0); play(m, (s) => (s.id % 11 === 0 ? 'miss' : 'perfect'));
    for (const s of m.shots) { if (s.flight === 'drop') { drops++; assert.equal(s.motion, 'highClear'); } if (s.motion === 'hairpin') flights.add(s.flight); } }
  assert.ok(drops > 0); assert.ok(flights.has('net') && flights.has('netLift')); });
test('상대가 찬스일 때 하이 클리어는 네트 앞(drop)을 보내지 않는다', () => {
  for (let seed = 1; seed <= 5; seed++) { const m = createMatch({ seed }); m.start(0); play(m, () => 'perfect');
    for (const c of m.chanceEvents) { const next = m.shots.find(s => s.hitBeat >= c.beat && s.team === 'them' && s.motion === 'highClear');
      assert.notEqual(next.flight, 'drop'); } } });
const flightsWith = (mix) => { const out = []; for (let seed = 1; seed <= 20; seed++) {
  const m = createMatch({ seed, config: { ...CONFIG, shots: { ...CONFIG.shots, mix } } }); m.start(0); play(m, (s) => (s.id % 11 === 0 ? 'miss' : 'perfect'));
  out.push(...m.shots.filter((s) => s.motion === 'highClear').map((s) => s.flight)); } return out; };
test('mix.drop을 0으로 하면 하이 클리어가 네트 앞(drop)을 보내지 않는다', () => {
  const f = flightsWith({ long: 0.55, mid: 0.2, short: 0.15, drop: 0 }); assert.ok(f.length > 50); assert.ok(!f.includes('drop')); });
test('mix는 합으로 나눈 비율: long 1, drop 1이면 둘 다 나온다', () => {
  const f = flightsWith({ long: 1, mid: 0, short: 0, drop: 1 }); assert.ok(f.includes('drop')); assert.ok(f.filter((x) => x === 'long').length > f.filter((x) => x === 'drop').length * 0.5); });
test('헤어핀 통계', () => { const m = hp(); m.resolvePlayer('perfect'); assert.deepEqual(m.statsBy.me.hairpin, { perfect: 1, good: 0, miss: 0 }); });

test('5점 내기: 계속 실패하면 0:5, 박자가 정확히 맞는다', () => { const m = createMatch({ seed: 1 }); m.start(0); play(m, () => 'miss');
  assert.deepEqual(m.score, { us: 0, them: 5 }); assert.equal(m.winner, 'them'); assert.equal(m.endBeat, 60);
  assert.deepEqual(m.points.map(p => p.beat), [12, 24, 36, 48, 60]);
  assert.deepEqual(m.shots.filter(s => s.motion === 'serve').map(s => [s.hitter, s.hitBeat]), [['opp1', 8], ['opp1', 20], ['opp1', 32], ['opp1', 44], ['opp1', 56]]);
  assert.deepEqual(m.tempoEvents, [{ beat: 0, bpm: 90 }, { beat: 16, bpm: 110 }, { beat: 28, bpm: 130 }, { beat: 40, bpm: 150 }, { beat: 52, bpm: 170 }]); });
test('계속 성공하면 5:0, 득점은 모두 찬스 결정타', () => { const m = createMatch({ seed: 2 }); m.start(0); play(m, () => 'perfect');
  assert.deepEqual(m.score, { us: 5, them: 0 }); assert.ok(m.points.every(p => p.reason === 'winner'));
  for (const w of m.shots.filter(s => s.winner)) {
    const before = m.shots.filter(s => s.rally === w.rally && s.hitter === 'me' && s.motion !== 'serve' && s.hitBeat < w.hitBeat);
    assert.ok(before.length >= 6); assert.ok(['smash', 'push'].includes(w.motion)); assert.equal(w.result, 'whiff'); } });
test('찬스 전 스매시·푸쉬는 상대가 받는다', () => { let checked = 0;
  for (let seed = 1; seed <= 8; seed++) { const m = createMatch({ seed }); m.start(0); play(m, () => 'perfect');
    for (const s of m.shots.filter(s => s.hitter === 'me' && (s.motion === 'smash' || s.motion === 'push'))) {
      const n = m.shots.filter(x => x.rally === s.rally && x.hitter === 'me' && x.motion !== 'serve' && x.hitBeat < s.hitBeat).length;
      if (n < 6) { checked++; assert.equal(s.winner, false); assert.equal(s.result, 'auto'); } } }
  assert.ok(checked > 0); });
test('찬스 뒤 상대 하이 클리어는 나에게 중간 또는 짧게', () => {
  for (let seed = 1; seed <= 5; seed++) { const m = createMatch({ seed }); m.start(0); play(m, () => 'perfect');
    for (const c of m.chanceEvents) { const next = m.shots.find(s => s.hitBeat >= c.beat && s.team === 'them' && s.motion === 'highClear');
      assert.ok(['mid', 'short'].includes(next.flight)); assert.equal(next.receiver, 'me'); } } });
test('랠리 처음 두 타구는 길게', () => { const m = createMatch({ seed: 4 }); m.start(0); play(m, s => (s.id % 9 === 0 ? 'miss' : 'perfect'));
  for (let r = 1; r <= m.shots.at(-1).rally; r++) assert.ok(m.shots.filter(s => s.rally === r && s.motion !== 'serve').slice(0, 2).every(s => s.flight === 'long')); });
test('비행 박 수와 팀 교대', () => { const m = createMatch({ seed: 5 }); m.start(0); play(m, s => (s.id % 4 === 0 ? 'miss' : 'perfect'));
  for (const s of m.shots) { assert.equal(s.receiveBeat - s.hitBeat, MOTION_BEATS[s.receiveMotion]); assert.notEqual(teamOf(s.receiver), s.team); } });
test('템포: 타격 1박 뒤 +2, 혼자 하기 최대 180', () => { const m = createMatch({ seed: 3 }); m.start(0); play(m, () => 'perfect');
  assert.deepEqual(m.tempoEvents.slice(0, 2), [{ beat: 0, bpm: 90 }, { beat: 13, bpm: 92 }]);
  const cfg = { ...CONFIG, tempo: { ...CONFIG.tempo, perHitBpm: 10 } }; const f = createMatch({ seed: 3, config: cfg }); f.start(0); play(f, () => 'perfect');
  assert.ok(f.tempoEvents.every(e => e.bpm <= 180)); assert.ok(f.tempoEvents.some(e => e.bpm === 180)); });
test('점수가 날수록 타격마다 빨라지는 폭이 커진다', () => {
  const m = createMatch({ seed: 6 }); m.start(0);
  play(m, (s) => (s.rally <= 2 ? 'miss' : 'perfect'));
  // 0:2(앞선 팀 2점)에서 시작 130, 타격마다 2 + 0.8 × 2 = 3.6
  const i = m.tempoEvents.findIndex((e) => e.bpm === 130);
  assert.ok(i > 0);
  assert.ok(Math.abs(m.tempoEvents[i + 1].bpm - 133.6) < 1e-9, String(m.tempoEvents[i + 1].bpm));
});
test('같은 시드는 같은 경기', () => { const run = () => { const m = createMatch({ seed: 9 }); m.start(0); play(m, s => (s.id % 6 === 0 ? 'miss' : 'perfect')); return m.shots; };
  assert.deepEqual(run(), run()); });
test('대기 공이 없으면 resolvePlayer는 false', () => { const m = createMatch({ seed: 1 }); m.start(0); play(m, () => 'miss');
  assert.equal(m.resolvePlayer('good'), false); assert.deepEqual(m.score, { us: 0, them: 5 }); });
test('scoreAt은 박 기준', () => { const m = createMatch({ seed: 1 }); m.start(0); play(m, () => 'miss');
  assert.deepEqual(m.scoreAt(11.9), { us: 0, them: 0 }); assert.deepEqual(m.scoreAt(12), { us: 0, them: 1 }); });

// 찬스의 스매시·푸쉬(결정타 계획이 있는 공)까지 완벽으로 진행
function toWinnerChance(m) {
  for (let i = 0; i < 500; i++) {
    const s = m.pendingShot();
    if (s.next?.winner) return s;
    m.resolvePlayer('perfect');
  }
  throw new Error('no chance shot');
}

test('찬스 결정타는 완벽일 때만 득점', () => {
  const m = createMatch({ seed: 4 }); m.start(0);
  const s = toWinnerChance(m);
  m.resolvePlayer('perfect');
  const w = m.shots[m.shots.indexOf(s) + 1];
  assert.equal(w.winner, true); assert.equal(w.result, 'whiff'); assert.deepEqual(m.score, { us: 1, them: 0 });
});

test('찬스에서 좋아면 힘없이 떠서 상대가 스매시·푸쉬로 공격하고, 찬스는 사라진다', () => {
  for (const seed of [4, 5, 6, 7]) {
    const m = createMatch({ seed }); m.start(0);
    const s = toWinnerChance(m);
    m.resolvePlayer('good');
    const weak = m.shots[m.shots.indexOf(s) + 1];
    assert.equal(weak.winner, false);
    assert.ok(['mid', 'short'].includes(weak.flight), weak.flight);
    assert.ok(['smash', 'push'].includes(weak.receiveMotion));
    assert.equal(weak.result, 'auto');
    const back = m.shots[m.shots.indexOf(weak) + 1];
    assert.equal(back.receiver, 'me');
    assert.ok(['smashDown', 'pushDown'].includes(back.flight));
    assert.deepEqual(m.score, { us: 0, them: 0 });
    assert.equal(m.chance, false);
    assert.equal(m.streak, 0);
  }
});

// 상대 스매시·푸쉬를 언더 클리어로 받을 차례까지 완벽으로 진행
function toUnderClear(m) {
  for (let i = 0; i < 500; i++) {
    const s = m.pendingShot();
    if (s.receiveMotion === 'underClear') return s;
    m.resolvePlayer('perfect');
  }
  throw new Error('no under clear');
}

test('스매시·푸쉬를 언더 클리어 완벽으로 받으면 길게 걷어내 평소 랠리로', () => {
  for (const seed of [3, 4, 5]) {
    const m = createMatch({ seed }); m.start(0);
    const s = toUnderClear(m);
    m.resolvePlayer('perfect');
    const ret = m.shots[m.shots.indexOf(s) + 1];
    assert.equal(ret.flight, 'long'); assert.equal(ret.receiveMotion, 'highClear');
  }
});

test('언더 클리어를 좋아로 받으면 짧게 떠서 상대가 다시 스매시·푸쉬로 공격(실점은 아님)', () => {
  for (const seed of [3, 4, 5, 6]) {
    const m = createMatch({ seed }); m.start(0);
    const s = toUnderClear(m);
    const before = { ...m.score };
    m.resolvePlayer('good');
    const ret = m.shots[m.shots.indexOf(s) + 1];
    assert.ok(['mid', 'short'].includes(ret.flight), ret.flight);
    assert.ok(['smash', 'push'].includes(ret.receiveMotion));
    const again = m.shots[m.shots.indexOf(ret) + 1];
    assert.ok(['smashDown', 'pushDown'].includes(again.flight));
    assert.equal(again.receiveMotion, 'underClear');
    assert.deepEqual(m.score, before);
  }
});

test('최고 템포에서도 판정 구간(반 박)이 좋아 범위보다 넓다(혼자 하기 180, 사람끼리 마지막 점수 상한)', async () => {
  const { nearWindowMs, goodWindowMs } = await import('../src/core/judge.js');
  const lastPoint = CONFIG.match.targetPoints - 1; // 앞선 팀 점수 기준
  const v = CONFIG.tempo.versus;
  assert.equal(CONFIG.tempo.maxBpm, 180);
  for (const top of [CONFIG.tempo.maxBpm, v.maxBpm + v.maxBpmPerPoint * lastPoint]) {
    assert.ok(nearWindowMs(top, CONFIG.judge) > goodWindowMs(top, CONFIG.judge) + 20, `top ${top}`);
  }
});

test('찬스까지 세는 연속 기록은 완벽만 센다(좋아는 세지 않지만 기록을 없애지도 않음)', () => {
  let checked = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const m = createMatch({ seed }); m.start(0);
    // 좋아는 하이 클리어 받기에만 섞는다(찬스 결정타는 완벽이라 한 랠리에 찬스가 한 번).
    play(m, (s) => (s.id % 3 === 0 && s.receiveMotion === 'highClear' ? 'good' : 'perfect'));
    for (const c of m.chanceEvents) {
      const hit = m.shots.find((s) => s.hitBeat + 1 === c.beat && s.hitter === 'me');
      const mine = m.shots.filter((s) => s.rally === hit.rally && s.receiver === 'me' && s.receiveBeat <= hit.hitBeat);
      assert.equal(mine.filter((s) => s.result === 'perfect').length, 6);
      assert.equal(mine.at(-1).result, 'perfect');
      if (mine.some((s) => s.result === 'good')) checked++;
    }
  }
  assert.ok(checked > 0);
});

test('좋아만 치면 찬스가 오지 않는다', () => {
  const m = createMatch({ seed: 2 }); m.start(0);
  for (let i = 0; i < 40; i++) m.resolvePlayer('good');
  assert.equal(m.chanceEvents.length, 0);
  assert.equal(m.streak, 0);
});
