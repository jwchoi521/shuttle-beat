// 오디오 시계 기준 시각 계산. 판정과 화면은 모두 "들리는 시각"을 기준으로 한다.

// 터치 이벤트의 timeStamp(ms, performance.now 기준)를 오디오 시계 시각으로 바꾼다.
// 기준이 다르거나(1970년 기준 등) 미래 값이면 지금 시각으로 본다.
export function eventToAudioTime(eventTimeStampMs, perfNowMs, audioNow) {
  let age = perfNowMs - eventTimeStampMs;
  if (!Number.isFinite(eventTimeStampMs) || !(age >= 0) || age > 1000) age = 0;
  return audioNow - age / 1000;
}

export function tapOffsetMs({ tapAudioTime, calibMs, targetTime, latency }) {
  return (tapAudioTime - calibMs / 1000 - (targetTime + latency)) * 1000;
}

// 소리는 예약 시각 + 출력 지연(+ 사용자 보정)에 들린다. 지금 들리는 박.
export function heardBeat(tempoMap, audioNow, latency, calibMs = 0) {
  return tempoMap.beatAt(audioNow - latency - calibMs / 1000);
}

function median(values) {
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

// 보정용 클릭 일정: 4박 마디를 bars번. 매 마디 4번째 박(accent)이 탭할 박(targets).
export function calibrationSchedule({ t0, config }) {
  const { bars, beatsPerBar, bpm } = config.calibration;
  const spb = 60 / bpm;
  const clicks = Array.from({ length: bars * beatsPerBar }, (_, i) => ({ time: t0 + i * spb, accent: i % beatsPerBar === beatsPerBar - 1 }));
  return { clicks, targets: clicks.filter((c) => c.accent).map((c) => c.time) };
}

// 메트로놈 탭 결과로 보정값(ms)을 구한다.
// 클릭 하나에는 가장 가까운 탭 하나만 쓰고, 서로 다른 클릭에 맞춘 탭이 적거나 탭이 너무 흩어져 있으면 null.
export function calibrationFromTaps({ tapTimes, clickTimes, latency, config }) {
  const c = config.calibration;
  const perClick = new Map();
  for (const tap of tapTimes) {
    let idx = -1;
    let best = Infinity;
    clickTimes.forEach((click, i) => {
      const o = (tap - (click + latency)) * 1000;
      if (Math.abs(o) < Math.abs(best)) { best = o; idx = i; }
    });
    if (Math.abs(best) > c.validWindowMs) continue;
    if (!perClick.has(idx) || Math.abs(best) < Math.abs(perClick.get(idx))) perClick.set(idx, best);
  }
  const offsets = [...perClick.values()];
  if (offsets.length < c.minValidTaps) return null;
  const mid = median(offsets);
  if (median(offsets.map((o) => Math.abs(o - mid))) > c.maxSpreadMs) return null;
  const clamped = Math.max(-c.maxOffsetMs, Math.min(c.maxOffsetMs, mid));
  return Math.round(clamped) || 0;
}
