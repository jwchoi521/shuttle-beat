// 튜토리얼: 네 동작을 차례로 한 번씩 성공할 때까지 연습한다. 컴퓨터가 지금 연습할 동작이 나오도록 공을 보낸다.
import { CONFIG } from '../config.js';
import { createMatch } from './match.js';

export const TUTORIAL_ORDER = ['highClear', 'underClear', 'smash', 'push'];

export const TUTORIAL_CONFIG = {
  ...CONFIG,
  tempo: { startBpm: 80, perHitBpm: 0, perHitPerPointBpm: 0, perPointBpm: 0, maxBpm: 80 },
  rally: { chanceStreak: 999 },
  match: { targetPoints: 999 },
  shots: { ...CONFIG.shots, warmupHits: 0 },
};

// 상대가 나에게 치는 하이 클리어 / 내가 상대에게 치는 하이 클리어의 공 종류
const TO_ME = { highClear: 'long', underClear: 'long', smash: 'mid', push: 'short' };
const TO_THEM = { highClear: 'long', underClear: 'mid', smash: 'long', push: 'long' };

export function createTutorial({ seed = 1 } = {}) {
  let match = null;
  const done = () => {
    const ok = new Set(match.shots
      .filter((s) => s.receiver === 'me' && (s.result === 'perfect' || s.result === 'good'))
      .map((s) => s.receiveMotion));
    return TUTORIAL_ORDER.filter((m) => ok.has(m));
  };
  const target = () => TUTORIAL_ORDER.find((m) => !done().includes(m)) ?? null;
  const steer = ({ team }) => {
    const t = target() ?? 'highClear';
    return team === 'them' ? TO_ME[t] : TO_THEM[t];
  };
  match = createMatch({ mode: 'singles', seed, config: TUTORIAL_CONFIG, steer });
  match.start(0);
  return {
    match,
    get done() { return done(); },
    get target() { return target(); },
    get finished() { return target() === null; },
  };
}
