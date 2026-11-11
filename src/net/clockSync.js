// 서버 시계 맞추기(브라우저 API 없음). 표본: { sent, received } = 이 기기의 performance.now(ms), server = 서버 Date.now(ms).
// 서버 시각 ≈ 이 기기 시각 + offset. 왕복이 가장 짧은 표본이 가장 정확하다.
export function estimateOffset(samples) {
  let best = null;
  for (const s of samples) {
    const rtt = s.received - s.sent;
    if (!best || rtt < best.rtt) best = { rtt, offset: s.server - (s.sent + rtt / 2) };
  }
  return best ? best.offset : null;
}

// 서버 시각(ms)을 이 기기의 오디오 시계 시각(초)으로.
export function serverToAudio({ serverMs, offsetMs, perfNowMs, audioNow }) {
  return audioNow + (serverMs - offsetMs - perfNowMs) / 1000;
}
