// 모든 조정값. 설계 문서(docs/superpowers/specs/2026-11-10-rhythm-badminton-design.md)의 값을 그대로 옮김.
export const CONFIG = {
  // 좋아 범위는 goodMs와 박자의 goodBeats 중 작은 쪽(빠른 템포에서 반 박 판정 구간보다 좁게 유지).
  judge: { perfectMs: 55, goodMs: 130, goodBeats: 0.4, nearBeats: 0.5 },
  // 템포 기준 점수 = 앞선 팀의 점수(두 팀 중 높은 쪽).
  // 타격마다 perHitBpm + perHitPerPointBpm × 기준 점수만큼, 랠리가 바뀔 때 기준은 perPointBpm × 기준 점수만큼 빨라진다.
  // perPointBpm·maxBpm은 혼자 하기 값(사람끼리는 versus 값).
  // 사람끼리(versus): 타격마다 빨라지는 폭은 똑같이 커지되 maxPerHitBpm까지만, 최고 템포는 maxBpm에서 점수마다 maxBpmPerPoint씩 오른다.
  // 최고 템포는 혼자·사람끼리 모두 180(maxBpmPerPoint 0: 점수가 나도 오르지 않음).
  tempo: { startBpm: 90, perHitBpm: 2, perHitPerPointBpm: 0.8, perPointBpm: 20, maxBpm: 180, versus: { perPointBpm: 10, maxBpm: 180, maxPerHitBpm: 4, maxBpmPerPoint: 0 } },
  // mix: 하이 클리어가 보내는 공 비율(네 값을 합으로 나눠 씀, 0이면 그 공은 안 나옴. drop = 네트 앞, 헤어핀으로 받음). hairpinRepeat: 헤어핀을 헤어핀으로 받을 확률(나머지는 언더 클리어로 들어 올림).
  shots: { warmupHits: 2, mix: { long: 0.45, mid: 0.2, short: 0.15, drop: 0.2 }, hairpinRepeat: 0.6 },
  // chanceStreak: 찬스까지 연속 성공 수. pressureOnGood: 스매시·푸쉬를 언더 클리어 '좋아'로 받으면 짧게 떠서 다시 공격받음.
  rally: { chanceStreak: 6, pressureOnGood: true },
  match: { targetPoints: 5 },
  doubles: { playerReceiveProb: 0.55, maxPartnerStreak: 2 },
  // 타이밍 보정: "똑 똑 똑 삑" 4박 마디를 bars번 들려주고, 매 마디 4번째(높은 삑)에만 탭한다.
  // 클릭 간격의 절반(90BPM → 333ms)이 유효 범위(300ms)보다 커야 다른 박의 탭과 헷갈리지 않는다.
  calibration: { bars: 4, beatsPerBar: 4, bpm: 90, minValidTaps: 3, validWindowMs: 300, maxOffsetMs: 250, maxSpreadMs: 50 },
  flow: { introBeats: 8, pointBeats: 4, resetBeats: 4, beatsPerBar: 4, resultDelayBeats: 8 },
  audio: { lookaheadSec: 0.12, tickMs: 25, startLeadSec: 0.3 },
};
