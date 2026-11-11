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

// 튜토리얼 진행표: 네 동작 중 끝낸 것은 초록, 지금 연습할 것은 노랑.
const TUTORIAL_CHIPS = [['highClear', '하이 클리어'], ['underClear', '언더 클리어'], ['smash', '스매시'], ['push', '푸쉬']];
function tutorialBoard(ctx, { done, target }) {
  const w = 200, gap = 14, y = 22, h = 62;
  let x = (STAGE.w - (w * 4 + gap * 3)) / 2;
  for (const [motion, name] of TUTORIAL_CHIPS) {
    const isDone = done.includes(motion);
    const isNow = motion === target;
    box(ctx, x, y, w, h, 18, isDone ? '#5CC97B' : isNow ? '#FFD23F' : '#FFFFFF', INK, isNow ? 7 : 5);
    label(ctx, `${isDone ? '✓ ' : ''}${name}`, x + w / 2, y + h / 2, 30, isDone ? '#FFFFFF' : INK, { stroke: null });
    x += w + gap;
  }
  label(ctx, '연습: 노란 동작을 성공하면 다음으로', STAGE.w / 2, 116, 28, INK);
}

// opts: { mode, judgeAt: {x, y} | null, tutorial: { done, target } | null }
export function drawHud(ctx, view, { mode, judgeAt = null, tutorial = null }) {
  if (tutorial) tutorialBoard(ctx, tutorial);
  else scoreboard(ctx, view, mode);
  if (view.banner) banner(ctx, view.banner);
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
