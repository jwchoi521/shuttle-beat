// 동작별·박자별 자세 키프레임. 설계 3절의 자세를 숫자로 옮긴 것(tests/poses.test.js가 확인).
import { legAngles, solveSkeleton } from './skeleton.js';
import { MOTION_BEATS } from '../core/motions.js';

// 발 위치로 다리 각도를 구해 자세를 만든다.
// racketBehind: 1이면 아래팔과 라켓을 몸 뒤에 그린다(하이 클리어 3박처럼 라켓이 등 뒤로 내려간 자세).
function P({ hipX = 0, hipY, torso = 85, rUpper, rFore, racket, oUpper, oFore, rFoot, oFoot, racketBehind = 0 }) {
  const hip = { x: hipX, y: hipY };
  const r = legAngles(hip, { x: rFoot[0], y: rFoot[1] });
  const o = legAngles(hip, { x: oFoot[0], y: oFoot[1] });
  return { hipX, hipY, torso, rUpper, rFore, racket, oUpper, oFore, rThigh: r.thigh, rShin: r.shin, oThigh: o.thigh, oShin: o.shin, racketBehind };
}

export const READY = P({ hipY: 138, torso: 85, rUpper: -60, rFore: -10, racket: 60, oUpper: -70, oFore: -20, rFoot: [28, 0], oFoot: [-28, 0] });

// 바운스(스플릿 스텝): 다리를 벌리고 무릎을 굽힌 채 착지.
const BOUNCE = P({ hipY: 128, torso: 80, rUpper: -40, rFore: 10, racket: 70, oUpper: -60, oFore: 0, rFoot: [42, 0], oFoot: [-40, 0] });

// 하이 클리어: 1박 반대발(왼발)이 뒤로, 2박 라켓발(오른발)이 그보다 더 뒤로 + 라켓 머리 위 대각선 앞,
// 3박 팔꿈치 앞·라켓 헤드 엉덩이까지.
const HC1 = P({ hipX: -30, hipY: 126, torso: 92, rUpper: 20, rFore: 70, racket: 100, oUpper: 30, oFore: 50, rFoot: [35, 0], oFoot: [-80, 0] });
const HC2 = P({ hipX: -95, hipY: 128, torso: 95, rUpper: 60, rFore: 95, racket: 60, oUpper: 50, oFore: 60, rFoot: [-130, 0], oFoot: [-75, 0] });
const HC3 = P({ hipX: -95, hipY: 126, torso: 95, rUpper: 35, rFore: 175, racket: -105, oUpper: 55, oFore: 70, rFoot: [-130, 0], oFoot: [-75, 0], racketBehind: 1 });
const HC_HIT = P({ hipX: -85, hipY: 134, torso: 88, rUpper: 85, rFore: 88, racket: 90, oUpper: -50, oFore: -80, rFoot: [-120, 0], oFoot: [-70, 0] });
const HC_FOLLOW = P({ hipX: -70, hipY: 130, torso: 78, rUpper: -30, rFore: -60, racket: -100, oUpper: -70, oFore: -90, rFoot: [-95, 0], oFoot: [-45, 0] });

// 스매시: 발은 하이 클리어와 같고, 3박에 점프해서 공중, 타점은 조금 앞.
const SM3 = P({ hipX: -95, hipY: 205, torso: 95, rUpper: 35, rFore: 175, racket: -105, oUpper: 55, oFore: 70, rFoot: [-110, 70], oFoot: [-60, 80], racketBehind: 1 });
const SM_HIT = P({ hipX: -90, hipY: 205, torso: 80, rUpper: 70, rFore: 75, racket: 70, oUpper: -40, oFore: -80, rFoot: [-95, 70], oFoot: [-55, 70] });
const SM_FOLLOW = P({ hipX: -70, hipY: 122, torso: 70, rUpper: -50, rFore: -70, racket: -110, oUpper: -70, oFore: -90, rFoot: [-80, 0], oFoot: [-30, 0] });

// 앞으로 가는 동작(언더 클리어·푸쉬)의 발: 1박에 왼발이 오른발 앞으로 교차해 딛고, hit에 오른발이 왼발 앞으로 런지.
const FWD1 = { rFoot: [25, 0], oFoot: [85, 0] };
const FWD_HIT = { rFoot: [165, 0], oFoot: [70, 0] };

// 언더 클리어: 1박 반대발 + 팔 앞으로(헤드 아래), hit은 라켓발 런지 + 위로 던지듯.
const UC1 = {
  fore: P({ hipX: 30, hipY: 118, torso: 70, rUpper: -15, rFore: -20, racket: -110, oUpper: -100, oFore: -120, ...FWD1 }),
  // 백핸드: 팔꿈치가 먼저 나가고 손목·라켓이 아래로 처진 모양
  back: P({ hipX: 30, hipY: 118, torso: 70, rUpper: 35, rFore: -55, racket: -95, oUpper: -100, oFore: -120, ...FWD1 }),
};
const UC_HIT = {
  // 타점은 앞쪽 낮은 곳(받아 올려 치는 순간). 라켓이 위로 올라가는 건 팔로스루에서.
  fore: P({ hipX: 75, hipY: 105, torso: 65, rUpper: -10, rFore: 5, racket: 20, oUpper: -150, oFore: -160, ...FWD_HIT }),
  back: P({ hipX: 75, hipY: 105, torso: 65, rUpper: 5, rFore: 15, racket: 25, oUpper: -150, oFore: -160, ...FWD_HIT }),
};
const UC_FOLLOW = {
  fore: P({ hipX: 70, hipY: 110, torso: 72, rUpper: 30, rFore: 70, racket: 110, oUpper: -140, oFore: -150, rFoot: [155, 0], oFoot: [70, 0] }),
  back: P({ hipX: 70, hipY: 110, torso: 72, rUpper: 40, rFore: 80, racket: 115, oUpper: -140, oFore: -150, rFoot: [155, 0], oFoot: [70, 0] }),
};

// 푸쉬: 스매시를 작게 한 모양(점프 없음). 손목을 꺾지 않고 팔 전체를 어깨 축으로 내린다.
// 1박: 왼발 교차 + 팔과 라켓을 수직 위로 세운다.
// hit: 오른발 런지 + 곧게 편 팔이 수직에서 대각선 위(약 45°)까지 내려오며 맞힌다. follow: 팔이 수평까지 더 내려간다.
const PU1 = P({ hipX: 30, hipY: 124, torso: 82, rUpper: 88, rFore: 90, racket: 85, oUpper: -40, oFore: -20, ...FWD1 });
const PU_HIT = P({ hipX: 70, hipY: 112, torso: 80, rUpper: 50, rFore: 50, racket: 40, oUpper: -70, oFore: -100, ...FWD_HIT });
// 친 뒤에도 팔이 비스듬히 아래까지 계속 내려가고 라켓도 아래를 향한다(내려친 느낌).
const PU_FOLLOW = P({ hipX: 72, hipY: 112, torso: 70, rUpper: -25, rFore: -35, racket: -60, oUpper: -80, oFore: -100, ...FWD_HIT });

// 서브(자동, 언더핸드 하이 서브). 4가지 학습 동작에는 들어가지 않는다.
const SERVE_PREP = P({ hipY: 136, torso: 85, rUpper: -120, rFore: -100, racket: -150, oUpper: -10, oFore: 20, rFoot: [-20, 0], oFoot: [35, 0] });
const SERVE_HIT = P({ hipY: 136, torso: 80, rUpper: -50, rFore: -10, racket: 20, oUpper: -60, oFore: -40, rFoot: [-10, 0], oFoot: [40, 0] });
const SERVE_FOLLOW = P({ hipY: 136, torso: 85, rUpper: 30, rFore: 70, racket: 100, oUpper: -60, oFore: -40, rFoot: [0, 0], oFoot: [40, 0] });

const sided = (v, side) => (v.fore ? v[side === 'back' ? 'back' : 'fore'] : v);

const AUTO = {
  highClear: [BOUNCE, HC1, HC2, HC3],
  smash: [BOUNCE, HC1, HC2, SM3],
  underClear: [BOUNCE, UC1],
  push: [BOUNCE, PU1],
};
const CONTACT = { highClear: HC_HIT, smash: SM_HIT, underClear: UC_HIT, push: PU_HIT, serve: SERVE_HIT };
const FOLLOW = { highClear: HC_FOLLOW, smash: SM_FOLLOW, underClear: UC_FOLLOW, push: PU_FOLLOW, serve: SERVE_FOLLOW };

export function keyframesFor(motion, side = null) {
  return AUTO[motion].map((p, beat) => ({ beat, pose: sided(p, side) }));
}

export function contactPose(motion, side = null) {
  return sided(CONTACT[motion], side);
}

export function followPose(motion, side = null) {
  return sided(FOLLOW[motion], side);
}

const smooth = (t) => t * t * (3 - 2 * t);

function mix(a, b, t) {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const k = smooth(t);
  const out = {};
  for (const key of Object.keys(a)) out[key] = a[key] + (b[key] - a[key]) * k;
  return out;
}

// 스윙: 탭한 순간의 자세(pre)에서 SWING_BEATS 동안 타점 자세로 휘두르고, 이어서 팔로스루 → 기본 자세.
// 푸쉬는 내려친 팔로스루 자세에서 잠깐 머물러 아래로 내려친 느낌을 남긴다.
const SWING_BEATS = 0.1;
const FOLLOW_TIMING = { default: { to: 0.5, hold: 0.5 }, push: { to: 0.45, hold: 0.75 } };
function afterSwing(motion, side, t, pre = null) {
  const contact = contactPose(motion, side);
  if (pre && t < SWING_BEATS - 1e-9) return mix(pre, contact, t / SWING_BEATS);
  const u = pre ? t - SWING_BEATS : t;
  const { to, hold } = FOLLOW_TIMING[motion] ?? FOLLOW_TIMING.default;
  const follow = followPose(motion, side);
  if (u < to) return mix(contact, follow, u / to);
  if (u < hold) return follow;
  if (u < 1) return mix(follow, READY, (u - hold) / (1 - hold));
  return READY;
}

// 바운스(스플릿 스텝) 반동: 박에 맞춰 살짝 뛰어올랐다가(0~0.3박), 착지하며 무릎을 굽혀 눌렀다가(0.3~0.55박) 이어진다.
const HOP_UP = 26;
const HOP_DIP = 12;
function withBounce(pose, mb) {
  if (mb <= 0 || mb >= 0.55) return pose;
  if (mb < 0.3) return { ...pose, hipY: pose.hipY + HOP_UP * Math.sin((Math.PI * mb) / 0.3) };
  // 착지: 발은 바닥에 둔 채 엉덩이만 낮춰 무릎이 굽게 한다.
  const sk = solveSkeleton(pose);
  const hipY = pose.hipY - HOP_DIP * Math.sin((Math.PI * (mb - 0.3)) / 0.25);
  const hip = { x: pose.hipX, y: hipY };
  const r = legAngles(hip, sk.rAnkle);
  const o = legAngles(hip, sk.oAnkle);
  return { ...pose, hipY, rThigh: r.thigh, rShin: r.shin, oThigh: o.thigh, oShin: o.shin };
}

export function poseAt(motion, motionBeat, opts = {}) {
  const pose = basePoseAt(motion, motionBeat, opts);
  const swung = opts.swingBeat !== null && opts.swingBeat !== undefined && motionBeat >= opts.swingBeat;
  return MOTION_BEATS[motion] && !swung ? withBounce(pose, motionBeat) : pose;
}

function basePoseAt(motion, motionBeat, { side = null, swingBeat = null } = {}) {
  if (motion === 'idle') return READY;
  if (motion === 'serve') {
    if (motionBeat < -2) return READY;
    if (motionBeat < -1) return mix(READY, SERVE_PREP, motionBeat + 2);
    if (motionBeat < 0) return mix(SERVE_PREP, SERVE_HIT, motionBeat + 1);
    return afterSwing('serve', null, motionBeat);
  }
  if (motionBeat < 0) return READY;
  if (swingBeat !== null && motionBeat >= swingBeat) {
    const pre = basePoseAt(motion, swingBeat, { side, swingBeat: null });
    return afterSwing(motion, side, motionBeat - swingBeat, pre);
  }
  const frames = keyframesFor(motion, side);
  const last = MOTION_BEATS[motion] - 1;
  if (motionBeat >= last) return frames[last].pose;
  const i = Math.floor(motionBeat);
  return mix(frames[i].pose, frames[i + 1].pose, motionBeat - i);
}

export function contactPoint(motion, side = null) {
  return solveSkeleton(contactPose(motion, side)).racketHead;
}
