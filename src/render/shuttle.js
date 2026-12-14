// 셔틀 위치(화면 좌표, 박 기준, 브라우저 API 없음).
import { STAGE } from './layout.js';

// 궤적 높이(화면 px). 네트 테스트(tests/shuttle.test.js)가 통과하도록 정한 값.
// net(헤어핀끼리)은 네트를 아주 살짝 넘고, netLift는 받는 사람이 중간 자리라 조금 더 높다.
export const ARC = Object.freeze({ long: 250, mid: 200, short: 180, smashDown: 30, pushDown: 0, drop: 240, net: 65, netLift: 160 });

const STRAIGHT = new Set(['smashDown', 'pushDown']);

// 진행도 u → 수평 진행. 직선 공은 빨리 출발해 조금 느려지며 도착하고, u > 1이면 같은 속도로 이어 간다.
function ease(flight, u) {
  if (!STRAIGHT.has(flight)) return u;
  if (u <= 1) return u + 0.5 * u * (1 - u);
  return 1 + 0.5 * (u - 1);
}

function along(shot, u, p0, p1) {
  const e = ease(shot.flight, u);
  return {
    x: p0.x + (p1.x - p0.x) * e,
    y: p0.y + (p1.y - p0.y) * e - ARC[shot.flight] * 4 * u * (1 - u),
  };
}

function withAngle(shot, u, p0, p1, extra) {
  const a = along(shot, u, p0, p1);
  const b = along(shot, u + 0.01, p0, p1);
  return { visible: true, x: a.x, y: a.y, angle: Math.atan2(b.y - a.y, b.x - a.x), falling: false, ...extra };
}

const IN_MARGIN = 45;
function inCourt(x, usSide) {
  const [lo, hi] = usSide ? [STAGE.courtL + IN_MARGIN, STAGE.netX - IN_MARGIN] : [STAGE.netX + IN_MARGIN, STAGE.courtR - IN_MARGIN];
  return Math.max(lo, Math.min(hi, x));
}

export function shuttleState(match, beat, { contactAt }) {
  let shot = null;
  for (const s of match.shots) {
    if (s.hitBeat > beat) break;
    shot = s;
  }
  if (!shot) return { visible: false, x: 0, y: 0, angle: 0, falling: false };
  const p0 = contactAt(shot.hitter, shot.hitBeat);
  const p1 = contactAt(shot.receiver, shot.receiveBeat);
  const dur = shot.receiveBeat - shot.hitBeat;
  const u = (beat - shot.hitBeat) / dur;
  if (beat <= shot.receiveBeat) return withAngle(shot, Math.max(0, u), p0, p1);

  if (shot.result === 'miss' || shot.result === 'whiff') {
    const next = match.shots.find((s) => s.motion === 'serve' && s.hitBeat > shot.receiveBeat);
    if (next && beat >= next.hitBeat - 4) return { visible: false, x: 0, y: 0, angle: 0, falling: true };
    const t = Math.min(1, (beat - shot.receiveBeat) / 0.5);
    const dir = Math.sign(p1.x - p0.x) || 1;
    // 못 받은 공은 언제나 받는 사람 쪽 코트 라인 안(IN)에 떨어진다.
    const landX = inCourt(p1.x + dir * 60, p1.x < STAGE.netX);
    return { visible: true, x: p1.x + (landX - p1.x) * t, y: p1.y + (STAGE.floorY - p1.y) * t * t, angle: Math.PI / 2, falling: true };
  }
  // 판정 대기: 같은 궤적으로 최대 0.5박 더 날아간다.
  return withAngle(shot, Math.min(u, 1 + 0.5 / dur), p0, p1);
}
