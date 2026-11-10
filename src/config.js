// 모든 조정값. 설계 문서(docs/superpowers/specs/2026-11-10-rhythm-badminton-design.md)의 값을 그대로 옮김.
export const CONFIG = {
  judge: { perfectMs: 55, goodMs: 130, nearBeats: 0.5 },
  tempo: { startBpm: 90, perHitBpm: 1, perPointBpm: 4, maxBpm: 150 },
  shots: { warmupHits: 2, mix: { long: 0.65, mid: 0.2, short: 0.15 } },
  rally: { chanceStreak: 6 },
  match: { targetPoints: 3 },
  doubles: { playerReceiveProb: 0.55, maxPartnerStreak: 2 },
  // 클릭 간격의 절반(80BPM → 375ms)이 유효 범위(300ms)보다 커야 엇박 탭과 헷갈리지 않는다.
  calibration: { clicks: 8, bpm: 80, minValidTaps: 4, validWindowMs: 300, maxOffsetMs: 250, maxSpreadMs: 50 },
  flow: { introBeats: 8, pointBeats: 4, resetBeats: 4, beatsPerBar: 4, resultDelayBeats: 8 },
  audio: { lookaheadSec: 0.12, tickMs: 25, startLeadSec: 0.3 },
};
