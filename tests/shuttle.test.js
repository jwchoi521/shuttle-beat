import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from '../src/core/match.js';
import { STAGE } from '../src/render/layout.js';
import { contactAt } from '../src/render/choreo.js';
import { shuttleState } from '../src/render/shuttle.js';
import { play, hairpinConfig } from './helpers.js';

const games = () => [1, 2, 3].flatMap(seed => ['singles', 'doubles'].map(mode => { const m = createMatch({ mode, seed }); m.start(0); play(m, s => (s.id % 7 === 0 ? 'miss' : 'perfect')); return m; }));
const hpGames = () => [1, 0.5].flatMap(r => ['singles', 'doubles'].map(mode => { const m = createMatch({ mode, seed: 2, config: hairpinConfig({ hairpinRepeat: r }) }); m.start(0); play(m, s => (s.id % 7 === 0 ? 'miss' : 'perfect')); return m; }));
const allGames = () => [...games(), ...hpGames()];

test('셔틀은 보낸 사람 타점에서 출발해 받는 사람 타점에 도착', () => { for (const m of [games()[1], ...hpGames()]) { const ca = (id, b) => contactAt(m, id, b);
  for (const s of m.shots.slice(0, 20)) { const a = shuttleState(m, s.hitBeat, { contactAt: ca }), b = shuttleState(m, s.receiveBeat - 1e-6, { contactAt: ca });
    assert.ok(Math.abs(a.x - ca(s.hitter, s.hitBeat).x) < 1e-6); assert.ok(Math.abs(b.x - ca(s.receiver, s.receiveBeat).x) < 1); } } });
test('헤어핀끼리 오가는 공(net)은 네트를 아주 살짝(10~40px) 넘는다', () => { let checked = 0;
  for (const m of hpGames()) { const ca = (id, b) => contactAt(m, id, b);
    for (const s of m.shots.filter(x => x.flight === 'net')) { let prev = shuttleState(m, s.hitBeat, { contactAt: ca });
      for (let b = s.hitBeat + 0.005; b < s.receiveBeat; b += 0.005) { const cur = shuttleState(m, b, { contactAt: ca });
        if ((prev.x - STAGE.netX) * (cur.x - STAGE.netX) <= 0) { assert.ok(cur.y <= STAGE.netTopY - 10 && cur.y >= STAGE.netTopY - 40, `y=${cur.y}`); checked++; } prev = cur; } } }
  assert.ok(checked > 0); });
test('헤어핀 타점은 네트 바로 앞(15~60px)', () => { const m = hpGames()[0];
  const s = m.shots.find(x => x.receiveMotion === 'hairpin' && x.receiver === 'me'); const x = contactAt(m, 'me', s.receiveBeat).x;
  assert.ok(x >= STAGE.netX - 60 && x <= STAGE.netX - 15, `x=${x}`); });
test('모든 궤적은 네트를 넘는다', () => { for (const m of allGames()) { const ca = (id, b) => contactAt(m, id, b);
  for (const s of m.shots) { let prev = shuttleState(m, s.hitBeat, { contactAt: ca });
    for (let b = s.hitBeat + 0.01; b < s.receiveBeat; b += 0.01) { const cur = shuttleState(m, b, { contactAt: ca });
      if ((prev.x - STAGE.netX) * (cur.x - STAGE.netX) <= 0) assert.ok(cur.y < STAGE.netTopY - 10, `${s.flight} y=${cur.y}`); prev = cur; } } } });
test('실패하면 바닥으로', () => { const m = createMatch({ seed: 1 }); m.start(0); play(m, () => 'miss'); const ca = (id, b) => contactAt(m, id, b);
  const st = shuttleState(m, m.points[0].beat + 0.6, { contactAt: ca }); assert.ok(st.visible && st.falling); assert.equal(st.y, STAGE.floorY); });

test('못 받은 셔틀은 받는 사람 쪽 코트 안(IN)에 떨어진다 — 하이 클리어를 놓쳐도 라인 밖으로 나가지 않음', () => {
  let checked = 0;
  for (const mode of ['singles', 'doubles']) for (let seed = 1; seed <= 4; seed++) for (const config of [undefined, hairpinConfig({ hairpinRepeat: 0.5 })]) {
    const m = createMatch({ mode, seed, config }); m.start(0);
    play(m, (s) => (s.id % 3 === 0 ? 'miss' : 'perfect'));
    const ca = (id, b) => contactAt(m, id, b);
    for (const s of m.shots.filter((x) => x.result === 'miss' || x.result === 'whiff')) {
      const st = shuttleState(m, s.receiveBeat + 0.6, { contactAt: ca });
      assert.equal(st.y, STAGE.floorY);
      const usSide = ca(s.receiver, s.receiveBeat).x < STAGE.netX;
      if (usSide) assert.ok(st.x >= STAGE.courtL + 20 && st.x <= STAGE.netX - 20, `${s.receiveMotion} x=${st.x}`);
      else assert.ok(st.x >= STAGE.netX + 20 && st.x <= STAGE.courtR - 20, `${s.receiveMotion} x=${st.x}`);
      if (s.receiveMotion === 'highClear') checked++;
    }
  }
  assert.ok(checked > 0);
});

test('코트가 넓어서 받는 타점은 모두 라인 안쪽 깊숙이 있다(하이 클리어가 나가는 궤적처럼 보이지 않게)', () => {
  for (const m of allGames()) {
    const ca = (id, b) => contactAt(m, id, b);
    for (const s of m.shots) {
      const x = ca(s.receiver, s.receiveBeat).x;
      assert.ok(x >= STAGE.courtL + 80 && x <= STAGE.courtR - 80, `${s.receiveMotion} x=${x}`);
    }
  }
});

test('푸쉬 공은 타점에서 대각선 아래로 곧게 날아간다(드롭처럼 휘지 않음)', () => {
  let checked = 0;
  for (const m of games()) {
    const ca = (id, b) => contactAt(m, id, b);
    for (const s of m.shots.filter((x) => x.flight === 'pushDown')) {
      const p0 = ca(s.hitter, s.hitBeat), p1 = ca(s.receiver, s.receiveBeat);
      assert.ok(p1.y > p0.y, 'goes down');
      const len = Math.hypot(p1.x - p0.x, p1.y - p0.y);
      for (let k = 1; k < 10; k++) {
        const b = s.hitBeat + (s.receiveBeat - s.hitBeat) * k / 10;
        const q = shuttleState(m, b, { contactAt: ca });
        const dist = Math.abs((p1.x - p0.x) * (q.y - p0.y) - (p1.y - p0.y) * (q.x - p0.x)) / len;
        assert.ok(dist < 1, `off line by ${dist}`);
      }
      checked++;
    }
  }
  assert.ok(checked > 0);
});
