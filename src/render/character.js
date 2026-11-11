// 만화 캐릭터 그리기. 팔다리는 굵은 두 마디 선이라 팔꿈치·무릎 꺾임이 잘 보인다.
import { solveSkeleton, DIMS } from './skeleton.js';
import { toScreen } from './layout.js';
import { footSide, footName } from '../core/motions.js';
import { SIDE_COLORS } from './hudView.js';
import { INK } from './court.js';

export const PALETTES = Object.freeze({
  me: { shirt: '#FF8A3D', shorts: '#3B3A6B', skin: '#FFD9B8', hair: '#4A2E1F', accent: '#FFD23F' },
  partner: { shirt: '#33C28A', shorts: '#2F4858', skin: '#F6C9A0', hair: '#2B2B2B', accent: '#FFFFFF' },
  opp1: { shirt: '#6C7BFF', shorts: '#2B2340', skin: '#FFD9B8', hair: '#1F1F3A', accent: '#FF6BA8' },
  opp2: { shirt: '#A66BFF', shorts: '#2B2340', skin: '#EBC09A', hair: '#5A3A22', accent: '#7FE0FF' },
});

const OUTLINE = 6;

function seg(ctx, pts, width, color) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + OUTLINE * 2;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function dot(ctx, p, r, fill) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = OUTLINE;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function shoe(ctx, ankle, facing, color) {
  ctx.beginPath();
  ctx.ellipse(ankle.x + 12 * facing, ankle.y + 4, 22, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = OUTLINE - 1;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function racket(ctx, hand, head) {
  const ang = Math.atan2(head.y - hand.y, head.x - hand.x);
  const neck = { x: head.x - Math.cos(ang) * DIMS.racketHeadR, y: head.y - Math.sin(ang) * DIMS.racketHeadR };
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(neck.x, neck.y); ctx.stroke();
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.ellipse(0, 0, DIMS.racketHeadR, DIMS.racketHeadR * 0.78, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(43,35,64,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let k = -2; k <= 2; k++) {
    ctx.moveTo(k * 10, -22); ctx.lineTo(k * 10, 22);
    ctx.moveTo(-28, k * 8); ctx.lineTo(28, k * 8);
  }
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, DIMS.racketHeadR, DIMS.racketHeadR * 0.78, 0, 0, Math.PI * 2);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.restore();
}

// 얼굴은 오른쪽을 보는 모습으로 그리고, 왼쪽을 보면 좌우로 뒤집는다.
function face(ctx, head, facing, palette, expression, isMe) {
  const r = DIMS.headR;
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.scale(facing, 1);
  dot(ctx, { x: 0, y: 0 }, r, palette.skin);
  // 머리카락: 뒤통수에서 정수리를 지나 이마 위까지
  ctx.beginPath();
  ctx.arc(-4, -4, r - 3, Math.PI * 0.82, Math.PI * 1.86);
  ctx.closePath();
  ctx.fillStyle = palette.hair;
  ctx.fill();
  if (isMe) {
    ctx.beginPath();
    ctx.arc(0, 0, r - 3, Math.PI * 1.08, Math.PI * 1.82);
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 10;
    ctx.stroke();
  }
  // 눈(옆모습이라 하나)과 볼
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.ellipse(18, 4, 5, expression === 'surprised' ? 9 : 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,120,120,0.5)';
  ctx.beginPath(); ctx.arc(10, 20, 7, 0, Math.PI * 2); ctx.fill();
  // 입
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (expression === 'surprised') { ctx.ellipse(28, 24, 6, 8, 0, 0, Math.PI * 2); ctx.fill(); }
  else if (expression === 'happy') { ctx.arc(26, 20, 10, 0, Math.PI); ctx.fill(); }
  else { ctx.arc(26, 16, 8, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke(); }
  ctx.restore();
}

function nameTag(ctx, head, text) {
  const y = head.y - DIMS.headR - 34;
  ctx.font = '26px Jua, sans-serif';
  const w = Math.max(60, ctx.measureText(text).width + 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(head.x - w / 2, y - 22, w, 38, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, head.x, y - 3);
}

// opts: { x, facing, pose, palette, handedness, isMe, expression, footFlash, marker, tag }
export function drawCharacter(ctx, { x, facing, pose, palette, handedness = 'right', isMe = false, expression = 'normal', footFlash = null, marker = isMe, tag = null }) {
  const sk = solveSkeleton(pose);
  const P = (p) => toScreen(p, x, facing);
  const j = Object.fromEntries(Object.entries(sk).map(([k, v]) => [k, P(v)]));
  const rSide = footSide('racket', handedness);
  const oSide = footSide('other', handedness);
  const shoeColor = (side) => (isMe ? SIDE_COLORS[side] : '#FFFFFF');

  const behind = pose.racketBehind > 0.5;
  const wristband = () => {
    if (!isMe) return;
    ctx.beginPath();
    ctx.arc(j.rHand.x, j.rHand.y, 12, 0, Math.PI * 2);
    ctx.strokeStyle = SIDE_COLORS[rSide];
    ctx.lineWidth = 7;
    ctx.stroke();
  };
  // 라켓이 등 뒤로 내려간 자세: 아래팔과 라켓을 몸보다 먼저(뒤에) 그린다.
  if (behind) {
    seg(ctx, [j.rElbow, j.rHand], 20, palette.skin);
    racket(ctx, j.rHand, j.racketHead);
    dot(ctx, j.rHand, 12, palette.skin);
    wristband();
  }
  // 반대 팔, 반대 다리(뒤)
  seg(ctx, [j.shoulder, j.oElbow, j.oHand], 20, palette.skin);
  seg(ctx, [j.shoulder, j.oElbow], 22, palette.shirt);
  seg(ctx, [j.hip, j.oKnee, j.oAnkle], 24, palette.skin);
  shoe(ctx, j.oAnkle, facing, shoeColor(oSide));

  // 몸통과 머리
  seg(ctx, [j.hip, j.shoulder], 50, palette.shirt);
  dot(ctx, j.hip, 28, palette.shorts);
  face(ctx, j.head, facing, palette, expression, isMe);

  // 라켓 쪽 다리, 라켓 팔과 라켓(맨 앞)
  seg(ctx, [j.hip, j.rKnee, j.rAnkle], 24, palette.skin);
  shoe(ctx, j.rAnkle, facing, shoeColor(rSide));
  if (behind) {
    // 위팔만 앞에: 팔꿈치가 앞을 향한 모양이 보이게
    seg(ctx, [j.shoulder, j.rElbow], 22, palette.shirt);
    dot(ctx, j.rElbow, 11, palette.skin);
  } else {
    seg(ctx, [j.shoulder, j.rElbow, j.rHand], 20, palette.skin);
    seg(ctx, [j.shoulder, j.rElbow], 22, palette.shirt);
    racket(ctx, j.rHand, j.racketHead);
    dot(ctx, j.rHand, 12, palette.skin);
    wristband();
  }

  if (!marker && tag) nameTag(ctx, j.head, tag);
  if (marker) {
    // '나' 표시
    const top = { x: j.head.x, y: j.head.y - DIMS.headR - 34 };
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.roundRect(top.x - 30, top.y - 26, 60, 40, 12); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(top.x - 10, top.y + 14); ctx.lineTo(top.x, top.y + 26); ctx.lineTo(top.x + 10, top.y + 14); ctx.fill(); ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '28px Jua, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('나', top.x, top.y - 5);
  }

  if (footFlash && footFlash.age < 0.5) {
    const ankle = footFlash.foot === 'racket' ? j.rAnkle : j.oAnkle;
    const side = footSide(footFlash.foot, handedness);
    const a = 1 - footFlash.age / 0.5;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.beginPath();
    ctx.arc(ankle.x + 12 * facing, ankle.y + 4, 34 + 16 * (1 - a), 0, Math.PI * 2);
    ctx.strokeStyle = SIDE_COLORS[side];
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.font = '34px Jua, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#FFFFFF';
    ctx.strokeText(footName(footFlash.foot, handedness), ankle.x + 12 * facing, ankle.y + 26);
    ctx.fillStyle = SIDE_COLORS[side];
    ctx.fillText(footName(footFlash.foot, handedness), ankle.x + 12 * facing, ankle.y + 26);
    ctx.restore();
  }
  return j;
}
