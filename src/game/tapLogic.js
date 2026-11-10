// 탭 한 번을 대기 중인 공에 대해 판정한다(브라우저 API 없음).
import { tapOffsetMs } from '../core/clock.js';
import { judgeTap, nearWindowMs, isExpired } from '../core/judge.js';

function offsetFor({ match, tempoMap, tapAudioTime, latency, calibMs }) {
  const shot = match.pendingShot();
  if (!shot) return null;
  const targetTime = tempoMap.timeAt(shot.receiveBeat);
  return { shot, offset: tapOffsetMs({ tapAudioTime, calibMs, targetTime, latency }) };
}

const nearFor = (tempoMap, shot, config) => nearWindowMs(tempoMap.bpmAt(shot.receiveBeat), config.judge);

export function classifyTap({ match, tempoMap, tapAudioTime, latency, calibMs, config }) {
  const r = offsetFor({ match, tempoMap, tapAudioTime, latency, calibMs });
  if (!r) return null;
  const verdict = judgeTap(r.offset, nearFor(tempoMap, r.shot, config), config.judge);
  return verdict ? { shot: r.shot, verdict } : null;
}

export function expiredShot({ match, tempoMap, audioNow, latency, calibMs, config }) {
  const r = offsetFor({ match, tempoMap, tapAudioTime: audioNow, latency, calibMs });
  return r && isExpired(r.offset, nearFor(tempoMap, r.shot, config)) ? r.shot : null;
}
