import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIMS, solveSkeleton } from '../src/render/skeleton.js';
import { READY, poseAt, contactPose, followPose, keyframesFor } from '../src/render/poses.js';

const S = (m, b) => solveSkeleton(poseAt(m, b));
const C = (m) => solveSkeleton(contactPose(m));
const foot = s => Math.min(s.rAnkle.y, s.oAnkle.y);
const M4 = ['highClear', 'smash'], M2 = ['underClear', 'push'];

test('서 있는 자세는 발이 바닥에', () => {
  const ground = [solveSkeleton(READY), ...['highClear', 'underClear', 'push'].flatMap(m => [0, 1, ...(M4.includes(m) ? [2, 3] : [])].map(b => S(m, b))),
    S('smash', 0), S('smash', 1), S('smash', 2), C('highClear'), C('underClear'), C('push')];
  for (const s of ground) assert.ok(Math.abs(foot(s)) <= 6); });
test('키는 315 이상', () => { const s = solveSkeleton(READY); assert.ok(s.head.y + DIMS.headR >= 315); });
// 스플릿 스텝은 두 발을 양옆(코트 깊이 방향)으로 벌리므로, 옆에서 보는 화면에서는 두 발이 거의 겹쳐 보인다.
test('바운스(스플릿 스텝): 두 발이 양옆이라 거의 겹쳐 보이고, 무릎 굽힘', () => { for (const m of [...M4, ...M2, 'hairpin']) { const s = S(m, 0);
  assert.ok(Math.abs(s.rAnkle.x - s.oAnkle.x) <= 25, `${m} 발 간격 ${Math.abs(s.rAnkle.x - s.oAnkle.x)}`); assert.ok(s.hip.y < DIMS.thigh + DIMS.shin - 10); } });
test('1박은 반대발, 2박은 라켓발', () => { for (const m of [...M4, ...M2]) assert.ok(Math.abs(S(m, 1).oAnkle.x - S(m, 0).oAnkle.x) >= 30);
  for (const m of M4) assert.ok(Math.abs(S(m, 2).rAnkle.x - S(m, 1).rAnkle.x) >= 30);
  for (const m of M2) assert.ok(Math.abs(C(m).rAnkle.x - S(m, 1).rAnkle.x) >= 30); });
test('하이 클리어 2박: 라켓이 머리 위 대각선 앞', () => { const s = S('highClear', 2); assert.ok(s.racketTip.y > s.head.y && s.racketTip.x > s.shoulder.x); });
test('하이 클리어·스매시 3박: 팔꿈치가 앞·위, 라켓 헤드가 엉덩이 근처', () => { for (const m of M4) { const s = S(m, 3);
  assert.ok(s.rElbow.y >= s.shoulder.y && s.rElbow.x > s.shoulder.x); assert.ok(s.racketTip.y < s.rHand.y); assert.ok(Math.abs(s.racketTip.y - s.hip.y) <= 50); } });
test('하이 클리어 타점은 머리 위', () => { const c = C('highClear'); assert.ok(c.racketHead.y > c.head.y + 80); assert.ok(Math.abs(c.racketHead.x - c.head.x) <= 40); });
test('스매시: 3박과 타점에서 공중, 타점은 조금 앞', () => { assert.ok(foot(S('smash', 3)) >= 20); assert.ok(foot(C('smash')) >= 20);
  assert.ok(C('smash').racketHead.x >= C('highClear').racketHead.x + 30); });
test('언더 클리어 1박: 팔 앞으로, 헤드 아래', () => { { const s = S('underClear', 1);
  assert.ok(s.rHand.x > s.shoulder.x + 80); assert.ok(s.racketTip.y < s.rHand.y); } });
test('언더 클리어 자세는 하나(포핸드·백핸드 구분 없음)', () => assert.equal(keyframesFor('underClear').length, 2));
test('언더 클리어 타점: 위로 던지듯, 라켓발 런지', () => { { const c = C('underClear');
  assert.ok(c.racketTip.y > c.rHand.y); assert.ok(c.rAnkle.x - c.oAnkle.x >= 60); } });
test('푸쉬 1박: 팔은 위 대각선, 헤드는 대각선 위', () => { const s = S('push', 1); assert.ok(s.rHand.y > s.shoulder.y); assert.ok(s.racketTip.y > s.rHand.y && s.racketTip.x > s.rHand.x); });
test('푸쉬 타점: 라켓을 내리며 앞으로', () => { const c = C('push'), s = S('push', 1);
  assert.ok(c.racketTip.y <= s.racketTip.y - 20); assert.ok(c.racketTip.x > c.rHand.x + 60); assert.ok(c.rAnkle.x - c.oAnkle.x >= 60); });
test('하이 클리어·스매시: 1박에 왼발(반대발)이 뒤로, 2박에 오른발(라켓발)이 그보다 더 뒤로', () => {
  for (const m of M4) { const s0 = S(m, 0), s1 = S(m, 1), s2 = S(m, 2);
    assert.ok(s1.oAnkle.x < s0.oAnkle.x - 30); assert.ok(s2.rAnkle.x < s1.rAnkle.x - 30); assert.ok(s2.rAnkle.x < s2.oAnkle.x); } });
test('언더 클리어·푸쉬: 1박에 왼발이 오른발 앞으로 교차, 타점에서 오른발이 왼발 앞으로', () => {
  for (const m of M2) { const s0 = S(m, 0), s1 = S(m, 1), c = C(m);
    assert.ok(s1.oAnkle.x > s1.rAnkle.x); assert.ok(s1.oAnkle.x > s0.oAnkle.x + 30); assert.ok(c.rAnkle.x > s1.oAnkle.x + 30); } });
test('푸쉬: 1박에 팔과 라켓이 수직 위로 서고, 타격 때 팔 전체가 수직에서 대각선 위로 내려오며 친다(손목을 꺾지 않음)', () => {
  const p1 = poseAt('push', 1), s1 = S('push', 1), cp = contactPose('push'), c = C('push'), fp = followPose('push'), uc = C('underClear');
  // 1박: 팔이 거의 수직, 라켓도 위로
  assert.ok(Math.abs(s1.rElbow.x - s1.shoulder.x) <= 20 && Math.abs(s1.rHand.x - s1.shoulder.x) <= 20);
  assert.ok(s1.rHand.y > s1.rElbow.y && s1.rElbow.y > s1.shoulder.y);
  assert.ok(Math.abs(s1.racketTip.x - s1.rHand.x) <= 40 && s1.racketTip.y > s1.rHand.y + 100);
  assert.ok(p1.rUpper >= 75);
  // 타점: 팔이 곧고(팔꿈치·손목을 거의 꺾지 않음) 대각선 위를 향함
  assert.ok(Math.abs(cp.rUpper - cp.rFore) <= 15 && Math.abs(cp.racket - cp.rFore) <= 25);
  assert.ok(cp.rUpper >= 25 && cp.rUpper <= 60);
  assert.ok(p1.rUpper - cp.rUpper >= 30);
  assert.ok(c.rHand.y > c.shoulder.y + 60 && c.racketHead.x > c.head.x + 100);
  // 언더 클리어는 손이 어깨 높이 이하에서 올려침
  assert.ok(uc.rHand.y < uc.shoulder.y + 30);
  // 친 뒤 팔이 더 내려감
  assert.ok(cp.rUpper - fp.rUpper >= 30 && solveSkeleton(fp).racketTip.y < c.racketTip.y - 60); });
test('바운스 박: 살짝 뛰어올랐다가(발이 뜸) 무릎을 굽혀 눌렀다 이어진다', () => {
  for (const m of [...M4, ...M2]) {
    const base = poseAt(m, 0);
    const up = solveSkeleton(poseAt(m, 0.15));
    const dip = poseAt(m, 0.4);
    assert.ok(foot(up) >= 15, `${m} hop ${foot(up)}`);
    assert.ok(dip.hipY < base.hipY);
    assert.ok(foot(solveSkeleton(poseAt(m, 0.7))) <= 6);
  } });
test('스윙 전에는 대기 자세 유지, 스윙하면 바로 타점 자세', () => {
  assert.deepEqual(poseAt('highClear', 3.9), poseAt('highClear', 3)); assert.deepEqual(poseAt('highClear', 4.2), poseAt('highClear', 3));
  // 탭(스윙) 순간에는 준비 자세에서 출발해 0.1박 뒤 타점 자세가 된다(순간 이동하지 않고 휘두르는 게 보이게).
  assert.deepEqual(poseAt('highClear', 3.95, { swingBeat: 3.95 }), poseAt('highClear', 3));
  assert.deepEqual(poseAt('highClear', 4.05, { swingBeat: 3.95 }), contactPose('highClear'));
  const mid = poseAt('push', 1.08, { swingBeat: 1.03 }).rUpper;
  assert.ok(mid < poseAt('push', 1).rUpper && mid > contactPose('push').rUpper); });
test('푸쉬: 친 뒤에도 팔이 계속 아래로 내려가 잠깐 머문다', () => {
  const sb = 1.9, fp = followPose('push'), c = C('push'), f = solveSkeleton(fp);
  assert.ok(fp.rUpper <= -15);
  assert.ok(f.racketTip.y < c.shoulder.y);
  assert.ok(poseAt('push', sb + 0.3, { swingBeat: sb }).rUpper < contactPose('push').rUpper - 20);
  assert.ok(poseAt('push', sb + 0.7, { swingBeat: sb }).rUpper <= fp.rUpper + 5); });
const ARM = ['torso', 'rUpper', 'rFore', 'racket'];
test('헤어핀 1박: 반대발이 앞으로, 라켓 헤드는 앞으로 수평에서 살짝 아래', () => {
  const s0 = S('hairpin', 0), s1 = S('hairpin', 1), p1 = poseAt('hairpin', 1);
  assert.ok(s1.oAnkle.x > s0.oAnkle.x + 30 && s1.oAnkle.x > s1.rAnkle.x);
  assert.ok(p1.racket < 0 && p1.racket >= -20);
  assert.ok(s1.racketHead.x > s1.rHand.x + 60 && s1.rHand.x > s1.shoulder.x + 60);
  assert.ok(Math.abs(foot(s1)) <= 6); });
test('헤어핀 타점: 라켓발 런지, 팔·라켓 각도는 1박 그대로(헤드 움직임 없음)', () => {
  const p1 = poseAt('hairpin', 1), cp = contactPose('hairpin'), fp = followPose('hairpin'), c = C('hairpin');
  for (const k of ARM) { assert.equal(cp[k], p1[k], k); assert.equal(fp[k], p1[k], k); }
  assert.ok(c.rAnkle.x > S('hairpin', 1).oAnkle.x + 30); assert.ok(Math.abs(foot(c)) <= 6); });
test('헤어핀: 1박 뒤 탭 전까지 1박 자세 유지, 탭하면 휘두르지 않고 몸만 나간다', () => {
  assert.deepEqual(poseAt('hairpin', 1.4), poseAt('hairpin', 1));
  const p1 = poseAt('hairpin', 1);
  for (const t of [0.05, 0.2, 0.4]) { const q = poseAt('hairpin', 1.5 + t, { swingBeat: 1.5 }); for (const k of ARM) assert.equal(q[k], p1[k], `${k}@${t}`); }
  assert.deepEqual(poseAt('hairpin', 1.5 + 0.1, { swingBeat: 1.5 }), contactPose('hairpin')); });
test('헤어핀도 바운스 박에 살짝 뛴다', () => { assert.ok(foot(solveSkeleton(poseAt('hairpin', 0.15))) >= 15); });
test('보간 값은 양 끝 사이', () => { const a = poseAt('highClear', 1).rUpper, b = poseAt('highClear', 2).rUpper, m = poseAt('highClear', 1.5).rUpper;
  assert.ok(m >= Math.min(a, b) && m <= Math.max(a, b)); });
