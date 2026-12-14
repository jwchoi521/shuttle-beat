import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness, LAT } from './sessionHarness.js';
import { createMatch } from '../src/core/match.js';
import { createTutorial } from '../src/core/tutorial.js';
import { MOTION_BEATS, receiveMotionFor } from '../src/core/motions.js';
import { TempoMap, syncTempo } from '../src/core/tempoMap.js';
import { hairpinConfig } from './helpers.js';

const near = (a, b) => Math.abs(a - b) < 1e-6;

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

// opp1 차례로 만들고, 그 공이 나에게 돌아올 HIT 박을 구한다.
function oppTurn(o) { o.match.resolvePlayer('perfect', 'me'); const p = o.match.pendingShot(); return { p, myBeat: p.receiveBeat + MOTION_BEATS[receiveMotionFor(p.next.flight)] }; }
test('온라인: 상대 공이 도착하기 전에 한 탭을, 공이 오면 그 시각으로 판정한다', async () => {
  const o = online(); const { p, myBeat } = oppTurn(o); const h = await harness({ extra: o.extra });
  h.runTo(h.s.tempoMap.timeAt(myBeat) + LAT);
  h.listeners.pointerdown({ timeStamp: h.perf(), cancelable: false });
  assert.deepEqual(o.sent, []);
  o.push({ shotId: p.id, slot: 'opp1', result: 'perfect' });
  const mine = o.match.pendingShot('me');
  assert.equal(o.sent.length, 1); assert.equal(o.sent[0][0], mine.id); assert.ok(['perfect', 'good'].includes(o.sent[0][1]));
  h.runTo(h.now() + 1); assert.equal(o.sent.length, 1); });
test('온라인: 반 박보다 오래된 기억 탭은 쓰지 않는다', async () => {
  const o = online(); const { p, myBeat } = oppTurn(o); const h = await harness({ extra: o.extra });
  h.runTo(h.s.tempoMap.timeAt(myBeat) + LAT);
  h.listeners.pointerdown({ timeStamp: h.perf(), cancelable: false });
  h.runTo(h.s.tempoMap.timeAt(myBeat + 0.6) + LAT);
  o.push({ shotId: p.id, slot: 'opp1', result: 'perfect' }); h.runTo(h.now() + 0.05);
  const mine = o.match.pendingShot('me') ?? o.match.shots.find(s => s.receiver === 'me' && s.hitBeat === p.receiveBeat);
  assert.deepEqual(o.sent, [[mine.id, 'miss']]); });

test('온라인: 내 이전 판정이 서버에서 아직 안 돌아왔을 때 한 탭도 기억했다가 판정한다', async () => {
  const o = online();
  const twin = createMatch({ seed: 1, humans: ['me', 'opp1'] }); twin.start(0);
  twin.resolvePlayer('perfect', 'me'); twin.resolvePlayer('perfect', 'opp1');
  const myBeat = twin.pendingShot('me').receiveBeat;
  const h = await harness({ extra: o.extra });
  const p = o.match.pendingShot();
  h.runTo(h.s.tempoMap.timeAt(p.receiveBeat) + LAT);
  h.listeners.pointerdown({ timeStamp: h.perf(), cancelable: false });
  // 플레이어는 실제 박(템포 변화 포함)에 맞춰 친다.
  const truth = new TempoMap({ beat: 0, time: h.s.tempoMap.timeAt(0), bpm: twin.tempoEvents[0].bpm });
  syncTempo(truth, twin.tempoEvents, 0);
  h.runTo(truth.timeAt(myBeat) + LAT);
  h.listeners.pointerdown({ timeStamp: h.perf(), cancelable: false });
  o.push({ shotId: p.id, slot: 'me', result: 'perfect' });
  const q = o.match.pendingShot();
  o.push({ shotId: q.id, slot: 'opp1', result: 'perfect' });
  const mine = o.match.pendingShot('me');
  assert.equal(o.sent.length, 2); assert.equal(o.sent[1][0], mine.id); assert.ok(['perfect', 'good'].includes(o.sent[1][1]));
});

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

test('튜토리얼: 다섯 동작을 다 하면 끝 알림', async () => {
  const tut = createTutorial({ seed: 3 });
  const ends = [];
  const h = await harness({ extra: { game: { match: tut.match, viewer: 'me', isDone: () => tut.finished }, autoplay: true, onEnd: (r) => ends.push(r) } });
  h.runTo(200);
  assert.equal(tut.finished, true);
  assert.equal(ends.length, 1);
  assert.equal(ends[0].tutorial, true);
});

test('온라인: 상대 판정이 오기 전에도 화면에 미리 붙은 공으로 음악 위상을 맞춘다', async () => {
  const match = createMatch({ seed: 1, humans: ['me', 'opp1'], config: hairpinConfig() }); match.start(0);
  match.resolvePlayer('perfect', 'me');
  const p = match.pendingShot(); assert.equal(p.receiver, 'opp1'); assert.equal(p.receiveBeat, 13.5);
  const net = { startAt: 5000, offsetMs: () => 0, ping: () => {}, send: () => {}, subscribe: () => () => {} };
  const h = await harness({ extra: { game: { match, viewer: 'me' }, net } });
  h.runTo(h.s.tempoMap.timeAt(15) + 0.05);
  const drums = (b) => h.played.filter((e) => (e.name === 'kick' || e.name === 'snare') && near(e.time, h.s.tempoMap.timeAt(b))).map((e) => e.name);
  // 13.5박(상대 헤어핀)부터 반 박 밀리고, 15박(내 헤어핀, 정수 박)에서 제자리.
  assert.deepEqual([drums(13), drums(13.5), drums(14), drums(14.5), drums(15)], [['snare'], ['snare'], [], ['kick'], ['snare']]);
});

test('온라인: 화면을 벗어나면 서버에 자리 비움을, 돌아오면 돌아옴을 알린다(멈추지는 않음)', async () => {
  const o = online(); const aways = []; o.net.away = (v) => aways.push(v);
  const h = await harness({ extra: o.extra });
  h.runTo(6);
  h.setVisibility('hidden');
  assert.deepEqual(aways, [true]);
  assert.equal(h.s.paused, false);
  h.setVisibility('visible');
  assert.deepEqual(aways, [true, false]);
});
