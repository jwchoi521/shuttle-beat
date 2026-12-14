import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness, LAT } from './sessionHarness.js';
import { hairpinConfig } from './helpers.js';

const MUSIC = new Set(['kick', 'snare', 'hat', 'bass', 'chord', 'lead']);
const near = (a, b) => Math.abs(a - b) < 1e-6;

async function pauseBeforeHit(h, beatsBefore) {
  const p = h.s.match.pendingShot();
  h.runTo(h.s.tempoMap.timeAt(p.receiveBeat - beatsBefore) + LAT);
  h.s.pause();
  h.addPerf(5000);
  return p;
}

test('이어 하기 카운트는 음악 박자 위에 있고 hit은 정수 박 뒤에 온다', async () => {
  const h = await harness();
  const p = await pauseBeforeHit(h, 0.63);
  h.played.length = 0;
  await h.s.resume();
  const c = h.clicks();
  const bs = 60 / h.s.tempoMap.bpmAt(p.receiveBeat);
  assert.equal(c.length, 4);
  for (let k = 1; k < 4; k++) assert.ok(near(c[k] - c[k - 1], bs));
  const n = (h.s.tempoMap.timeAt(p.receiveBeat) - c[0]) / bs;
  assert.ok(near(n, Math.round(n)), `hit is ${n} beats after the first click`);
  assert.equal(p.result, null);
});

test('카운트 중에 다시 멈추면 남은 클릭을 멈추고, 두 번째 카운트 중에 음악이 끼지 않는다', async () => {
  const h = await harness();
  const p = await pauseBeforeHit(h, 0.63);
  await h.s.resume();
  const c1 = h.clicks();
  const bs = 60 / h.s.tempoMap.bpmAt(p.receiveBeat);
  h.runTo(c1[0] + 1.5 * bs);
  const t2 = h.now();
  h.s.pause();
  const remaining = c1.filter((t) => t > t2).length;
  assert.equal(h.played.filter((e) => e.name === 'STOP:click').length, remaining);
  h.addPerf(3000);
  h.played.length = 0;
  await h.s.resume();
  const c2 = h.clicks();
  assert.equal(c2.length, 4);
  h.runTo(c2[3] + 0.01);
  const early = h.played.filter((e) => MUSIC.has(e.name) && e.time < c2[3] - 1e-6);
  assert.equal(early.length, 0, `music during count-in: ${early.length}`);
});

test('이어 하기: 헤어핀 뒤 밀린 랠리에서는 카운트도 반 박 밀려 엇박 HIT가 카운트 박 위에 오고, 제때 탭하면 완벽', async () => {
  const h = await harness({ extra: { config: hairpinConfig({ hairpinRepeat: 0 }) } });
  h.s.match.resolvePlayer('perfect');
  const p = await pauseBeforeHit(h, 0.63); assert.equal(p.receiveBeat, 15.5);
  h.played.length = 0; await h.s.resume();
  const c = h.clicks(); const bs = 60 / h.s.tempoMap.bpmAt(p.receiveBeat);
  const n = (h.s.tempoMap.timeAt(p.receiveBeat) - c[0]) / bs; assert.ok(near(n, Math.round(n)), `n=${n}`);
  h.runTo(h.s.tempoMap.timeAt(p.receiveBeat) + LAT);
  h.listeners.pointerdown({ timeStamp: h.perf(), cancelable: false });
  assert.equal(p.result, 'perfect'); });

test('계속하기를 두 번 눌러도 카운트는 한 번', async () => {
  const h = await harness();
  await pauseBeforeHit(h, 0.63);
  h.played.length = 0;
  await Promise.all([h.s.resume(), h.s.resume()]);
  assert.equal(h.clicks().length, 4);
});

test('이어 하기 도중 그만두면 클릭을 내지 않는다', async () => {
  const h = await harness();
  await pauseBeforeHit(h, 0.63);
  h.played.length = 0;
  const r = h.s.resume();
  h.s.stop();
  await r;
  assert.equal(h.clicks().length, 0);
});

test('밖에서 오디오가 끊기면(전화·알림) 일시정지 화면으로', async () => {
  const h = await harness();
  h.runTo(3);
  h.ac.state = 'interrupted';
  h.ctxListeners.statechange?.();
  assert.equal(h.s.paused, true);
  assert.deepEqual(h.pauses, [true]);
});

test('헤어핀 뒤 반 박에 오는 HIT에도 킥이나 스네어가 울린다', async () => {
  const h = await harness({ extra: { config: hairpinConfig({ hairpinRepeat: 0 }) } });
  h.s.match.resolvePlayer('perfect');
  const p = h.s.match.pendingShot(); assert.equal(p.receiveBeat, 15.5);
  h.runTo(h.s.tempoMap.timeAt(p.receiveBeat) - 0.05);
  const t = h.s.tempoMap.timeAt(p.receiveBeat); // 템포 변화가 반영된 뒤의 시각
  assert.ok(h.played.some((e) => (e.name === 'kick' || e.name === 'snare') && near(e.time, t)));
});
