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

// 소리는 예약 시각 + 출력 지연에 들린다. 지금 들리는 박.
export function heardBeat(tempoMap, audioNow, latency) {
  return tempoMap.beatAt(audioNow - latency);
}

function median(values) {
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

// 메트로놈 탭 결과로 보정값(ms)을 구한다. 유효한 탭이 적으면 null.
export function calibrationFromTaps({ tapTimes, clickTimes, latency, config }) {
  const c = config.calibration;
  const offsets = [];
  for (const tap of tapTimes) {
    let best = Infinity;
    for (const click of clickTimes) {
      const o = (tap - (click + latency)) * 1000;
      if (Math.abs(o) < Math.abs(best)) best = o;
    }
    if (Math.abs(best) <= c.validWindowMs) offsets.push(best);
  }
  if (offsets.length < c.minValidTaps) return null;
  const clamped = Math.max(-c.maxOffsetMs, Math.min(c.maxOffsetMs, median(offsets)));
  return Math.round(clamped) || 0;
}
