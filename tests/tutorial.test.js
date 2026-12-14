import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTutorial, TUTORIAL_ORDER } from '../src/core/tutorial.js';

test('튜토리얼 순서는 하이 클리어 → 언더 클리어 → 스매시 → 푸쉬 → 헤어핀', () => assert.deepEqual(TUTORIAL_ORDER, ['highClear', 'underClear', 'smash', 'push', 'hairpin']));

test('계속 성공하면 다섯 동작을 차례로 한 번씩 하고 끝난다', () => {
  const t = createTutorial({ seed: 3 });
  const seen = [];
  for (let i = 0; i < 100 && !t.finished; i++) {
    const s = t.match.pendingShot();
    if (s.receiveMotion === t.target) seen.push(s.receiveMotion);
    t.match.resolvePlayer('good');
  }
  assert.equal(t.finished, true);
  assert.deepEqual(seen, TUTORIAL_ORDER);
  assert.deepEqual(t.done, TUTORIAL_ORDER);
});

test('실패해도 같은 동작을 다시 연습하게 된다', () => {
  const t = createTutorial({ seed: 5 });
  let missedSmash = false;
  for (let i = 0; i < 200 && !t.finished; i++) {
    const s = t.match.pendingShot();
    const miss = s.receiveMotion === 'smash' && !missedSmash;
    if (miss) missedSmash = true;
    t.match.resolvePlayer(miss ? 'miss' : 'good');
  }
  assert.equal(missedSmash, true);
  assert.equal(t.finished, true);
});

test('튜토리얼은 느린 고정 템포이고 점수로 끝나지 않는다', () => {
  const t = createTutorial({ seed: 1 });
  for (let i = 0; i < 12; i++) t.match.resolvePlayer('miss');
  assert.equal(t.match.over, false);
  assert.ok(t.match.tempoEvents.every((e) => e.bpm === t.match.config.tempo.startBpm));
});

test('원하는 동작을 골라 바로 연습할 수 있고, 끝내면 남은 동작으로 이어진다', () => {
  for (const pick of ['push', 'smash', 'underClear', 'hairpin']) {
    const t = createTutorial({ seed: 7 });
    t.select(pick);
    assert.equal(t.target, pick);
    let first = null;
    for (let i = 0; i < 40 && !first; i++) {
      const s = t.match.pendingShot();
      if (s.receiveMotion !== 'highClear') first = s.receiveMotion;
      t.match.resolvePlayer('good');
    }
    assert.equal(first, pick);
    assert.ok(t.done.includes(pick));
    assert.equal(t.target, TUTORIAL_ORDER.find((m) => !t.done.includes(m)));
    assert.notEqual(t.target, pick);
  }
});

test('이미 끝낸 동작도 다시 골라 연습할 수 있다', () => {
  const t = createTutorial({ seed: 2 });
  for (let i = 0; i < 60 && !t.finished; i++) t.match.resolvePlayer('good');
  assert.equal(t.finished, true);
  t.select('smash');
  assert.equal(t.target, 'smash');
  assert.equal(t.finished, false);
});

test('튜토리얼에서는 언더 클리어를 좋아로 받아도 다시 공격받지 않는다', () => assert.equal(createTutorial({ seed: 1 }).match.config.rally.pressureOnGood, false));
