import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness, LAT } from './sessionHarness.js';
import { createMatch } from '../src/core/match.js';
import { createTutorial } from '../src/core/tutorial.js';

function online(viewer = 'me') {
  const sent = [];
  let push = null;
  const match = createMatch({ seed: 1, humans: ['me', 'opp1'] });
  match.start(0);
  const net = {
    startAt: 5000,
    offsetMs: () => 0,
    ping: () => {},
    send: (shotId, result) => sent.push([shotId, result]),
    subscribe: (fn) => { push = fn; return () => {}; },
  };
  return { match, net, sent, push: (j) => push(j), extra: { game: { match, viewer }, net } };
}

test('온라인: 시작 시각은 서버 시각에 맞춘다', async () => {
  const o = online();
  const h = await harness({ extra: o.extra });
  assert.ok(Math.abs(h.s.tempoMap.timeAt(0) - (5 - LAT)) < 1e-9);
});

test('온라인: 내 탭은 한 번만 서버로 보내고, 서버 판정이 와야 경기가 진행된다', async () => {
  const o = online();
  const h = await harness({ extra: o.extra });
  const p = o.match.pendingShot();
  h.runTo(h.s.tempoMap.timeAt(p.receiveBeat) + LAT);
  h.listeners.pointerdown({ timeStamp: h.perf(), cancelable: false });
  h.listeners.pointerdown({ timeStamp: h.perf(), cancelable: false });
  h.runTo(h.now() + 1);
  assert.deepEqual(o.sent, [[p.id, 'perfect']]);
  assert.equal(p.result, null);
  o.push({ shotId: p.id, slot: 'me', result: 'perfect' });
  assert.equal(p.result, 'perfect');
  assert.equal(o.match.pendingShot().receiver, 'opp1');
});

test('온라인: 내가 친 공은 서버 확인 전에도 화면에서 바로 넘어간다', async () => {
  const o = online();
  const h = await harness({ extra: o.extra });
  const p = o.match.pendingShot();
  h.runTo(h.s.tempoMap.timeAt(p.receiveBeat) + LAT);
  h.listeners.pointerdown({ timeStamp: h.perf(), cancelable: false });
  assert.equal(p.result, null);
  const last = h.s.view.shots.at(-1);
  assert.equal(last.projected, true);
  assert.equal(last.hitter, 'me');
  assert.equal(last.hitBeat, p.receiveBeat);
  assert.equal(last.receiver, 'opp1');
  o.push({ shotId: p.id, slot: 'me', result: 'perfect' });
  const real = h.s.view.shots.find((x) => x.id === p.id + 1);
  assert.equal(real.projected, undefined);
  assert.equal(real.hitBeat, last.hitBeat);
  assert.equal(real.flight, last.flight);
});

test('온라인: 강타를 좋아 타이밍에 치면 못 막은 것(실패)으로 보낸다', async () => {
  const o = online();
  let p = o.match.pendingShot();
  while (!(p.power && p.receiver === 'me')) { o.match.resolvePlayer(p.power ? 'good' : 'perfect', p.receiver); p = o.match.pendingShot(); }
  const h = await harness({ extra: o.extra });
  h.runTo(h.s.tempoMap.timeAt(p.receiveBeat) + LAT + 0.09);
  const before = h.played.length;
  h.listeners.pointerdown({ timeStamp: h.perf(), cancelable: false });
  assert.deepEqual(o.sent, [[p.id, 'miss']]);
  assert.ok(h.played.slice(before).some((e) => e.name === 'miss'));
});

test('온라인: 다른 사람 판정도 서버 소식대로 적용하고, 일시정지는 하지 않는다', async () => {
  const o = online('opp1');
  const h = await harness({ extra: o.extra });
  const p = o.match.pendingShot();
  h.s.pause();
  assert.equal(h.s.paused, false);
  o.push({ shotId: p.id, slot: 'me', result: 'good' });
  assert.equal(o.match.pendingShot().receiver, 'opp1');
});

test('온라인: 다른 사람이 칠 공이 나에게 돌아올 때의 바운스 소리를 미리 예약한다', async () => {
  const o = online('opp1');
  const h = await harness({ extra: o.extra });
  const p = o.match.pendingShot();
  const t = h.s.tempoMap.timeAt(p.receiveBeat);
  h.runTo(t - 0.05);
  assert.ok(h.played.some((e) => e.name === 'bounce' && Math.abs(e.time - t) < 1e-6));
});

test('튜토리얼: 네 동작을 다 하면 끝 알림', async () => {
  const tut = createTutorial({ seed: 3 });
  const ends = [];
  const h = await harness({ extra: { game: { match: tut.match, viewer: 'me', isDone: () => tut.finished }, autoplay: true, onEnd: (r) => ends.push(r) } });
  h.runTo(200);
  assert.equal(tut.finished, true);
  assert.equal(ends.length, 1);
  assert.equal(ends[0].tutorial, true);
});
