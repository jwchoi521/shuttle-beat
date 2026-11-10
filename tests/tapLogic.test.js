import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyTap, expiredShot } from '../src/game/tapLogic.js';
import { createMatch } from '../src/core/match.js';
import { TempoMap, syncTempo } from '../src/core/tempoMap.js';
import { CONFIG } from '../src/config.js';

// 첫 대기 공은 상대 서브(8박)를 받는 내 하이 클리어, hit 박 12
const L = 0.05;
function setup() { const match = createMatch({ seed: 1 }); match.start(0); const tempoMap = new TempoMap({ beat: 0, time: 0, bpm: 90 });
  const applied = syncTempo(tempoMap, match.tempoEvents, 0); return { match, tempoMap, applied }; }
const args = (o) => ({ latency: L, calibMs: 0, config: CONFIG, ...o });
test('정확한 탭은 완벽', () => { const { match, tempoMap } = setup(); const r = classifyTap(args({ match, tempoMap, tapAudioTime: tempoMap.timeAt(12) + L }));
  assert.equal(r.verdict, 'perfect'); assert.equal(r.shot.receiveBeat, 12); });
test('hit 박에서 먼 탭은 무시', () => { const { match, tempoMap } = setup(); assert.equal(classifyTap(args({ match, tempoMap, tapAudioTime: tempoMap.timeAt(11) + L })), null); });
test('빠른 두 번째 탭은 다음 공에 쓰이지 않는다', () => { const { match, tempoMap, applied } = setup(); const t = tempoMap.timeAt(12) + L;
  match.resolvePlayer(classifyTap(args({ match, tempoMap, tapAudioTime: t })).verdict); syncTempo(tempoMap, match.tempoEvents, applied);
  assert.equal(classifyTap(args({ match, tempoMap, tapAudioTime: t + 0.05 })), null); });
test('멈췄다 이어도 같은 공을 같은 간격으로 칠 수 있다', () => { const { match, tempoMap } = setup(); const oldT = tempoMap.timeAt(12); tempoMap.shift(10);
  assert.equal(expiredShot(args({ match, tempoMap, audioNow: oldT + L + 0.2 })), null);
  assert.equal(classifyTap(args({ match, tempoMap, tapAudioTime: oldT + 10 + L })).verdict, 'perfect'); });
test('늦은 탭(+0.2초)은 만료 전이라 늦어요로 판정', () => { const { match, tempoMap } = setup(); const T = tempoMap.timeAt(12) + L;
  assert.equal(expiredShot(args({ match, tempoMap, audioNow: T + 0.2 })), null);
  assert.equal(classifyTap(args({ match, tempoMap, tapAudioTime: T + 0.2 })).verdict, 'late'); });
test('판정 구간(0.5박)이 지나면 만료', () => { const { match, tempoMap } = setup(); const T = tempoMap.timeAt(12) + L; const half = 30 / tempoMap.bpmAt(12);
  assert.equal(expiredShot(args({ match, tempoMap, audioNow: T + half - 0.001 })), null); assert.equal(expiredShot(args({ match, tempoMap, audioNow: T + half + 0.001 })).receiveBeat, 12); });
