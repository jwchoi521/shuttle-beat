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

// 탭 없이 판정 구간(±0.5박)이 끝나면 실패. 그 전에 들어온 늦은 탭은 '늦어요'로 판정된다.
export function isExpired(offsetMs, nearMs) {
  return offsetMs > nearMs;
}
