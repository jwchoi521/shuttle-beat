import { CONFIG } from '../src/config.js';

export function play(match, policy, max = 2000) {
  for (let i = 0; i < max && !match.over; i++) { const s = match.pendingShot(); if (!s) throw new Error('no pending shot'); match.resolvePlayer(policy(s)); }
  if (!match.over) throw new Error('match did not end');
}

// 헤어핀 확인용 설정: 하이 클리어는 언제나 네트 앞(drop), 헤어핀은 언제나 net(hairpinRepeat 0이면 언제나 netLift).
export function hairpinConfig(shots = {}) {
  return { ...CONFIG, shots: { ...CONFIG.shots, warmupHits: 0, mix: { long: 0, mid: 0, short: 0, drop: 1 }, hairpinRepeat: 1, ...shots } };
}
