// 탭 판정. 설계 5절.
export function nearWindowMs(bpm, judgeCfg) {
  return (judgeCfg.nearBeats * 60000) / bpm;
}

export function judgeTap(offsetMs, nearMs, judgeCfg) {
  const a = Math.abs(offsetMs);
  if (a <= judgeCfg.perfectMs) return 'perfect';
  if (a <= judgeCfg.goodMs) return 'good';
  if (a <= nearMs) return offsetMs < 0 ? 'early' : 'late';
  return null;
}

export function isExpired(offsetMs, judgeCfg) {
  return offsetMs > judgeCfg.goodMs;
}
