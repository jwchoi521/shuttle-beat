import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DIMS, solveSkeleton } from '../src/render/skeleton.js';
import { READY, poseAt, contactPose, followPose } from '../src/render/poses.js';

const S = (m, b, side = null) => solveSkeleton(poseAt(m, b, { side }));
const C = (m, side = null) => solveSkeleton(contactPose(m, side));
const foot = s => Math.min(s.rAnkle.y, s.oAnkle.y);
const M4 = ['highClear', 'smash'], M2 = ['underClear', 'push'];

test('서 있는 자세는 발이 바닥에', () => {
  const ground = [solveSkeleton(READY), ...['highClear', 'underClear', 'push'].flatMap(m => [0, 1, ...(M4.includes(m) ? [2, 3] : [])].map(b => S(m, b, 'fore'))),
    S('smash', 0), S('smash', 1), S('smash', 2), C('highClear'), C('underClear', 'fore'), C('underClear', 'back'), C('push')];
  for (const s of ground) assert.ok(Math.abs(foot(s)) <= 6); });
test('키는 315 이상', () => { const s = solveSkeleton(READY); assert.ok(s.head.y + DIMS.headR >= 315); });
test('바운스: 다리 벌리고 무릎 굽힘', () => { for (const m of [...M4, ...M2]) { const s = S(m, 0, 'fore');
  assert.ok(Math.abs(s.rAnkle.x - s.oAnkle.x) >= 60); assert.ok(s.hip.y < DIMS.thigh + DIMS.shin - 10); } });
test('1박은 반대발, 2박은 라켓발', () => { for (const m of [...M4, ...M2]) assert.ok(Math.abs(S(m, 1, 'fore').oAnkle.x - S(m, 0, 'fore').oAnkle.x) >= 30);
  for (const m of M4) assert.ok(Math.abs(S(m, 2).rAnkle.x - S(m, 1).rAnkle.x) >= 30);
  for (const m of M2) assert.ok(Math.abs(C(m, 'fore').rAnkle.x - S(m, 1, 'fore').rAnkle.x) >= 30); });
test('하이 클리어 2박: 라켓이 머리 위 대각선 앞', () => { const s = S('highClear', 2); assert.ok(s.racketTip.y > s.head.y && s.racketTip.x > s.shoulder.x); });
test('하이 클리어·스매시 3박: 팔꿈치가 앞·위, 라켓 헤드가 엉덩이 근처', () => { for (const m of M4) { const s = S(m, 3);
  assert.ok(s.rElbow.y >= s.shoulder.y && s.rElbow.x > s.shoulder.x); assert.ok(s.racketTip.y < s.rHand.y); assert.ok(Math.abs(s.racketTip.y - s.hip.y) <= 50); } });
test('하이 클리어 타점은 머리 위', () => { const c = C('highClear'); assert.ok(c.racketHead.y > c.head.y + 80); assert.ok(Math.abs(c.racketHead.x - c.head.x) <= 40); });
test('스매시: 3박과 타점에서 공중, 타점은 조금 앞', () => { assert.ok(foot(S('smash', 3)) >= 20); assert.ok(foot(C('smash')) >= 20);
  assert.ok(C('smash').racketHead.x >= C('highClear').racketHead.x + 30); });
test('언더 클리어 1박: 팔 앞으로, 헤드 아래', () => { for (const side of ['fore', 'back']) { const s = S('underClear', 1, side);
  assert.ok(s.rHand.x > s.shoulder.x + 80); assert.ok(s.racketTip.y < s.rHand.y); } });
test('언더 클리어 포핸드와 백핸드는 모양이 다르다', () => assert.ok(Math.abs(poseAt('underClear', 1, { side: 'fore' }).rUpper - poseAt('underClear', 1, { side: 'back' }).rUpper) >= 20));
test('언더 클리어 타점: 위로 던지듯, 라켓발 런지', () => { for (const side of ['fore', 'back']) { const c = C('underClear', side);
  assert.ok(c.racketTip.y > c.rHand.y); assert.ok(c.rAnkle.x - c.oAnkle.x >= 60); } });
test('푸쉬 1박: 팔은 위 대각선, 헤드는 대각선 위', () => { const s = S('push', 1); assert.ok(s.rHand.y > s.shoulder.y); assert.ok(s.racketTip.y > s.rHand.y && s.racketTip.x > s.rHand.x); });
test('푸쉬 타점: 라켓을 내리며 앞으로', () => { const c = C('push'), s = S('push', 1);
  assert.ok(c.racketTip.y <= s.racketTip.y - 20); assert.ok(c.racketTip.x > c.rHand.x + 60); assert.ok(c.rAnkle.x - c.oAnkle.x >= 60); });
test('하이 클리어·스매시: 1박에 왼발(반대발)이 뒤로, 2박에 오른발(라켓발)이 그보다 더 뒤로', () => {
  for (const m of M4) { const s0 = S(m, 0), s1 = S(m, 1), s2 = S(m, 2);
    assert.ok(s1.oAnkle.x < s0.oAnkle.x - 30); assert.ok(s2.rAnkle.x < s1.rAnkle.x - 30); assert.ok(s2.rAnkle.x < s2.oAnkle.x); } });
test('언더 클리어·푸쉬: 1박에 왼발이 오른발 앞으로 교차, 타점에서 오른발이 왼발 앞으로', () => {
  for (const m of M2) for (const side of ['fore', 'back']) { const s0 = S(m, 0, side), s1 = S(m, 1, side), c = C(m, side);
    assert.ok(s1.oAnkle.x > s1.rAnkle.x); assert.ok(s1.oAnkle.x > s0.oAnkle.x + 30); assert.ok(c.rAnkle.x > s1.oAnkle.x + 30); } });
test('푸쉬: 바운스 다음 박에 헤드를 머리 위로 들고, 타격 때 손은 머리 위에서 헤드를 앞 대각선 아래로 내려친다', () => {
  const s1 = S('push', 1), c = C('push'), f = solveSkeleton(followPose('push')), uc = C('underClear', 'fore');
  assert.ok(s1.rElbow.y > s1.shoulder.y + 30); assert.ok(s1.racketHead.y > s1.head.y + 80);
  // 타점: 손은 머리보다 위, 헤드는 손보다 아래·앞(앞 대각선 아래)
  assert.ok(c.rHand.y > c.head.y + 20);
  assert.ok(c.racketTip.y < c.rHand.y - 30); assert.ok(c.racketTip.x > c.rHand.x + 60);
  assert.ok(Math.abs(c.racketHead.y - c.head.y) <= 60);
  // 언더 클리어(헤드가 손보다 위로 올려침)와 반대 방향
  assert.ok(uc.racketTip.y > uc.rHand.y);
  // 내려친 뒤 더 아래로
  assert.ok(f.racketTip.y < c.racketTip.y - 60); assert.ok(f.racketTip.x > c.rHand.x); });
test('바운스 박: 살짝 뛰어올랐다가(발이 뜸) 무릎을 굽혀 눌렀다 이어진다', () => {
  for (const m of [...M4, ...M2]) {
    const base = poseAt(m, 0, { side: 'fore' });
    const up = solveSkeleton(poseAt(m, 0.15, { side: 'fore' }));
    const dip = poseAt(m, 0.4, { side: 'fore' });
    assert.ok(foot(up) >= 15, `${m} hop ${foot(up)}`);
    assert.ok(dip.hipY < base.hipY);
    assert.ok(foot(solveSkeleton(poseAt(m, 0.7, { side: 'fore' }))) <= 6);
  } });
test('스윙 전에는 대기 자세 유지, 스윙하면 바로 타점 자세', () => {
  assert.deepEqual(poseAt('highClear', 3.9), poseAt('highClear', 3)); assert.deepEqual(poseAt('highClear', 4.2), poseAt('highClear', 3));
  assert.deepEqual(poseAt('highClear', 3.95, { swingBeat: 3.95 }), contactPose('highClear')); });
test('보간 값은 양 끝 사이', () => { const a = poseAt('highClear', 1).rUpper, b = poseAt('highClear', 2).rUpper, m = poseAt('highClear', 1.5).rUpper;
  assert.ok(m >= Math.min(a, b) && m <= Math.max(a, b)); });
