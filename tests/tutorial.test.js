import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTutorial, TUTORIAL_ORDER } from '../src/core/tutorial.js';

test('튜토리얼 순서는 하이 클리어 → 언더 클리어 → 스매시 → 푸쉬', () => assert.deepEqual(TUTORIAL_ORDER, ['highClear', 'underClear', 'smash', 'push']));

test('계속 성공하면 네 동작을 차례로 한 번씩 하고 끝난다', () => {
  const t = createTutorial({ seed: 3 });
  const seen = [];
  for (let i = 0; i < 60 && !t.finished; i++) {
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
