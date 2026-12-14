// 화면 안내 그리기: 점수판, 템포, 연속 게이지, 배너, 박자 안내 막대, 판정 문구.
import { STAGE } from './layout.js';
import { INK } from './court.js';

const FONT = 'Jua, sans-serif';

function label(ctx, text, x, y, size, fill, { stroke = '#FFFFFF', width = 10, align = 'center', base = 'middle' } = {}) {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = base;
  ctx.lineJoin = 'round';
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.strokeText(text, x, y); }
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function box(ctx, x, y, w, h, r, fill, line = INK, lw = 5) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (line) { ctx.strokeStyle = line; ctx.lineWidth = lw; ctx.stroke(); }
}

function scoreboard(ctx, view, mode) {
  const cx = STAGE.w / 2;
  box(ctx, cx - 190, 18, 380, 76, 22, '#FFFFFF');
  label(ctx, mode === 'doubles' ? '우리' : '나', cx - 120, 57, 34, '#FF8A3D', { stroke: null });
  label(ctx, `${view.score.us} : ${view.score.them}`, cx, 57, 50, INK, { stroke: null });
  label(ctx, '상대', cx + 120, 57, 34, '#6C7BFF', { stroke: null });
  // 연속 성공 게이지
  const n = view.chanceStreak;
  const filled = Math.min(view.streak, n);
  const gap = 34;
  const x0 = cx - ((n - 1) * gap) / 2;
  for (let i = 0; i < n; i++) {
    ctx.beginPath();
    ctx.arc(x0 + i * gap, 122, 12, 0, Math.PI * 2);
    ctx.fillStyle = i < filled ? (view.chance ? '#FF4D8D' : '#FFD23F') : '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.stroke();
  }
  label(ctx, `♩=${Math.round(view.bpm)}`, STAGE.w - 40, 50, 34, INK, { align: 'right' });
}

function banner(ctx, text) {
  const chance = text === '찬스!';
  label(ctx, text, STAGE.w / 2, 230, chance ? 96 : 76, chance ? '#FF4D8D' : '#FF8A3D', { width: 16 });
}

function guideBar(ctx, g) {
  const n = g.labels.length;
  const hitW = 190, cellW = n === 5 ? 210 : 330, gap = 14, h = 74, y = 812;
  const total = cellW * (n - 1) + hitW + gap * (n - 1);
  let x = (STAGE.w - total) / 2;
  ctx.save();
  ctx.globalAlpha = g.active ? 1 : 0.45;
  for (let i = 0; i < n; i++) {
    const isHit = i === n - 1;
    const w = isHit ? hitW : cellW;
    const now = i === g.index;
    const color = g.colors[i];
    const fill = now ? (isHit ? '#FF4D8D' : color ?? '#FFD23F') : '#FFFFFF';
    box(ctx, x, y - (isHit ? 10 : 0), w, h + (isHit ? 20 : 0), 18, fill, INK, now ? 7 : 5);
    const textColor = now ? '#FFFFFF' : color ?? INK;
    label(ctx, g.labels[i], x + w / 2, y + h / 2, isHit ? 44 : 34, textColor, { stroke: now ? INK : null, width: 6 });
    if (isHit && g.active && g.hitRing > 0 && g.hitRing < 1 && i !== g.index) {
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, 56 + 70 * g.hitRing, 0, Math.PI * 2);
      ctx.strokeStyle = '#FF4D8D';
      ctx.lineWidth = 8;
      ctx.stroke();
    }
    x += w + gap;
  }
  ctx.restore();
}

// 튜토리얼 박자 자: 0·1·2박 눈금, 2박 흐린 동그라미(다른 동작 HIT), 1.5박 분홍 HIT와 "반 박 빨리!", 지금 박 표시.
// 위치: "헤어핀!" 배너(230) 아래, 선수 머리 위.
export const RULER = Object.freeze({ cx: 800, y: 365, w: 520 });
function beatRuler(ctx, r) {
  const { cx, y, w } = RULER;
  const x = (b) => cx - w / 2 + (w / r.ghost) * b;
  ctx.save();
  box(ctx, cx - w / 2 - 70, y - 85, w + 140, 145, 24, 'rgba(255,255,255,0.92)', INK, 5);
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x(0), y); ctx.lineTo(x(r.ghost), y); ctx.stroke();
  for (const b of [0, 1, r.ghost]) {
    ctx.beginPath(); ctx.moveTo(x(b), y - 14); ctx.lineTo(x(b), y + 14); ctx.stroke();
    label(ctx, String(b), x(b), y + 36, 28, INK, { stroke: null });
  }
  label(ctx, String(r.hit), x(r.hit), y + 36, 28, '#FF4D8D', { stroke: null });
  // 다른 동작이었다면 칠 자리(2박): 흐린 점선 동그라미
  ctx.save(); ctx.setLineDash([8, 8]); ctx.strokeStyle = '#A9A9BC'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x(r.ghost), y, 24, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  // 헤어핀 HIT(1.5박)
  ctx.beginPath(); ctx.arc(x(r.hit), y, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#FF4D8D'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  // 2박 → 1.5박 화살표와 문구
  const ay = y - 48;
  ctx.strokeStyle = '#FF4D8D'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(x(r.ghost), ay); ctx.lineTo(x(r.hit) + 6, ay); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x(r.hit) + 22, ay - 12); ctx.lineTo(x(r.hit) + 4, ay); ctx.lineTo(x(r.hit) + 22, ay + 12); ctx.stroke();
  label(ctx, '반 박 빨리!', (x(0) + x(1)) / 2 + 40, ay, 38, '#FF4D8D', { width: 8 });
  // 지금 박
  const now = Math.max(0, Math.min(r.ghost + 0.25, r.at));
  ctx.beginPath(); ctx.arc(x(now), y, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#FFD23F'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
  ctx.restore();
}

// 튜토리얼 진행표: 다섯 동작 중 끝낸 것은 초록, 지금 연습할 것은 노랑.
// 동작 버튼(완료 ✓, 지금 연습 중 노랑)은 화면 위 DOM 버튼(main.js)이 맡고, 캔버스에는 처음 몇 초만 안내 문구를 그린다.
function tutorialBoard(ctx, hint) {
  if (hint) label(ctx, hint, STAGE.w / 2, 160, 30, INK);
}

// opts: { mode, judgeAt: {x, y} | null, tutorial: { done, target } | null }
export function drawHud(ctx, view, { mode, judgeAt = null, tutorial = null }) {
  if (tutorial) tutorialBoard(ctx, view.tutorialHint);
  else scoreboard(ctx, view, mode);
  if (view.banner) banner(ctx, view.banner);
  if (view.ruler) beatRuler(ctx, view.ruler);
  if (view.guide) guideBar(ctx, view.guide);
  if (view.judgment && judgeAt) {
    const j = view.judgment;
    const good = j.kind === 'perfect' || j.kind === 'good';
    const lift = 40 * j.age;
    ctx.save();
    ctx.globalAlpha = 1 - Math.max(0, j.age - 0.6) / 0.4;
    label(ctx, j.text, judgeAt.x, judgeAt.y - lift, j.kind === 'perfect' ? 70 : 58, good ? (j.kind === 'perfect' ? '#FF4D8D' : '#FF8A3D') : '#6C7BFF', { width: 12 });
    ctx.restore();
  }
}
