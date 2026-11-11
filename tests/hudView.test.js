import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hudView } from '../src/render/hudView.js';
import { createMatch } from '../src/core/match.js';
import { play } from './helpers.js';

const fresh = () => { const m = createMatch({ seed: 1 }); m.start(0); return m; };
test('내가 받을 때 안내 막대가 박자를 따라간다', () => { const v = hudView({ match: fresh(), beat: 9.2, handedness: 'right', lastJudgment: null });
  assert.deepEqual(v.guide.labels, ['바운스', '왼발', '오른발', '내리기', 'HIT']); assert.equal(v.guide.index, 1); assert.equal(v.guide.active, true);
  assert.equal(v.guide.colors[1], '#3A7BFF'); assert.equal(v.guide.colors[2], '#FF4D4D'); assert.equal(v.banner, '하이 클리어!'); });
test('왼손잡이 색', () => { const v = hudView({ match: fresh(), beat: 9.2, handedness: 'left', lastJudgment: null }); assert.equal(v.guide.colors[1], '#FF4D4D'); });
test('HIT 고리는 마지막 1박 동안 줄어든다', () => { const g = b => hudView({ match: fresh(), beat: b, handedness: 'right', lastJudgment: null }).guide.hitRing;
  assert.equal(g(11), 1); assert.equal(g(11.5), 0.5); assert.equal(g(12), 0); });
test('랠리 사이에는 안내가 없다', () => { const m = fresh(); m.resolvePlayer('miss'); assert.equal(hudView({ match: m, beat: 15, handedness: 'right', lastJudgment: null }).guide, null); });
test('찬스 배너', () => { const m = createMatch({ seed: 2 }); m.start(0); play(m, () => 'perfect');
  assert.equal(hudView({ match: m, beat: m.chanceEvents[0].beat + 0.5, handedness: 'right', lastJudgment: null }).banner, '찬스!'); });
test('점수는 박 기준', () => { const m = fresh(); m.resolvePlayer('miss'); assert.deepEqual(hudView({ match: m, beat: 12.5, handedness: 'right', lastJudgment: null }).score, { us: 0, them: 1 }); });

test('연습 안내 문구는 처음 몇 초만', () => {
  const v = (beat) => hudView({ match: fresh(), beat, handedness: 'right', lastJudgment: null, tutorial: { target: 'push', done: [] } });
  assert.match(v(1).tutorialHint, /푸쉬/);
  assert.equal(v(10).tutorialHint, null);
  assert.equal(hudView({ match: fresh(), beat: 1, handedness: 'right', lastJudgment: null }).tutorialHint, null);
});

test('강타가 날아오면 받는 사람에게 강타 배너', () => {
  const m = createMatch({ seed: 1, humans: ['me', 'opp1'] }); m.start(0);
  let p = m.pendingShot();
  while (!(p.power && p.receiver === 'me')) { m.resolvePlayer(p.power ? 'good' : 'perfect', p.receiver); p = m.pendingShot(); }
  assert.match(hudView({ match: m, beat: p.hitBeat + 0.5, handedness: 'right', lastJudgment: null }).banner, /강타/);
});
