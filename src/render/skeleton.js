// 만화 캐릭터 뼈대. 캐릭터 기준 좌표: 앞 = +x, 위 = +y, 바닥 y = 0. 각도는 절대각(도), 0 = 앞, 90 = 위.
// r* = 라켓 쪽 팔·다리, o* = 반대쪽.
export const DIMS = Object.freeze({
  torso: 110, neck: 18, headR: 42, upperArm: 62, foreArm: 58, thigh: 74, shin: 72, racketShaft: 70, racketHeadR: 32,
});

const RAD = Math.PI / 180;
const step = (p, len, deg) => ({ x: p.x + len * Math.cos(deg * RAD), y: p.y + len * Math.sin(deg * RAD) });

export function solveSkeleton(pose, dims = DIMS) {
  const hip = { x: pose.hipX, y: pose.hipY };
  const shoulder = step(hip, dims.torso, pose.torso);
  const neck = step(shoulder, dims.neck, pose.torso);
  const head = step(neck, dims.headR, pose.torso);
  const rElbow = step(shoulder, dims.upperArm, pose.rUpper);
  const rHand = step(rElbow, dims.foreArm, pose.rFore);
  const racketHead = step(rHand, dims.racketShaft + dims.racketHeadR, pose.racket);
  const racketTip = step(rHand, dims.racketShaft + 2 * dims.racketHeadR, pose.racket);
  const oElbow = step(shoulder, dims.upperArm, pose.oUpper);
  const oHand = step(oElbow, dims.foreArm, pose.oFore);
  const rKnee = step(hip, dims.thigh, pose.rThigh);
  const rAnkle = step(rKnee, dims.shin, pose.rShin);
  const oKnee = step(hip, dims.thigh, pose.oThigh);
  const oAnkle = step(oKnee, dims.shin, pose.oShin);
  return { hip, neck, head, shoulder, rElbow, rHand, racketHead, racketTip, oElbow, oHand, rKnee, rAnkle, oKnee, oAnkle };
}

// 2마디 다리 역기구학: 엉덩이에서 발목 목표까지. 무릎은 앞(+x)으로 굽힌다.
export function legAngles(hip, ankle, dims = DIMS) {
  const dx = ankle.x - hip.x;
  const dy = ankle.y - hip.y;
  const d = Math.min(Math.hypot(dx, dy), dims.thigh + dims.shin - 0.01);
  const toTarget = Math.atan2(dy, dx);
  const cosA = (dims.thigh ** 2 + d ** 2 - dims.shin ** 2) / (2 * dims.thigh * d);
  const thigh = toTarget + Math.acos(Math.max(-1, Math.min(1, cosA)));
  const knee = { x: hip.x + dims.thigh * Math.cos(thigh), y: hip.y + dims.thigh * Math.sin(thigh) };
  const target = { x: hip.x + d * Math.cos(toTarget), y: hip.y + d * Math.sin(toTarget) };
  const shin = Math.atan2(target.y - knee.y, target.x - knee.x);
  return { thigh: thigh / RAD, shin: shin / RAD };
}
