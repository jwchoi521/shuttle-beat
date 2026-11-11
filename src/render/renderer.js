// 한 프레임 그리기: 코트 → 선수 → 셔틀 → 효과 → 화면 안내.
import { createStage } from './stage.js';
import { drawCourt, INK } from './court.js';
import { drawCharacter, PALETTES } from './character.js';
import { createEffects } from './effects.js';
import { hudView } from './hudView.js';
import { drawHud } from './hud.js';
import { actorState, contactAt } from './choreo.js';
import { poseAt } from './poses.js';
import { shuttleState } from './shuttle.js';
import { footSteps } from '../core/motions.js';
import { teamOf } from '../core/match.js';

const DRAW_ORDER = ['partner', 'opp2', 'opp1', 'me'];

function expressionFor(id, match, beat, lastJudgment) {
  let last = null;
  for (const p of match.points) if (p.beat <= beat) last = p;
  if (last) {
    const next = match.shots.find((s) => s.motion === 'serve' && s.hitBeat > last.beat);
    if (!next || beat < next.hitBeat) return teamOf(id) === last.team ? 'happy' : 'surprised';
  }
  if (id === 'me' && lastJudgment?.kind === 'perfect' && beat - lastJudgment.beat < 1) return 'happy';
  return 'normal';
}

function drawShuttle(ctx, s, trail) {
  if (!s.visible) { trail.length = 0; return; }
  trail.push({ x: s.x, y: s.y });
  if (trail.length > 7) trail.shift();
  ctx.save();
  for (let i = 0; i < trail.length - 1; i++) {
    ctx.globalAlpha = (i + 1) / trail.length * 0.35;
    ctx.beginPath(); ctx.arc(trail[i].x, trail[i].y, 6 + i, 0, Math.PI * 2); ctx.fillStyle = '#FFFFFF'; ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  // 코르크(앞)와 깃털(뒤)
  ctx.beginPath();
  ctx.moveTo(-6, -9); ctx.lineTo(-30, -18); ctx.lineTo(-30, 18); ctx.lineTo(-6, 9); ctx.closePath();
  ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fillStyle = '#FF8A3D'; ctx.fill(); ctx.stroke();
  ctx.restore();
}

export function createRenderer(canvas) {
  const stage = createStage(canvas);
  const ctx = stage.ctx;
  const fx = createEffects();
  const trail = [];
  const fired = new Set();
  let lastWall = performance.now();

  function triggers(match, beat, me, meJoints, lastJudgment) {
    // 발 딛는 박에 먼지, 완벽 판정에 별, 결정타 득점에 흔들림
    if (me.shot) {
      for (const f of footSteps(me.motion)) {
        const key = `step:${me.shot.id}:${f.beat}`;
        if (me.motionBeat >= f.beat && me.motionBeat < f.beat + 0.3 && !fired.has(key)) {
          fired.add(key);
          const ankle = f.foot === 'racket' ? meJoints.rAnkle : meJoints.oAnkle;
          fx.dust(ankle.x, ankle.y);
        }
      }
    }
    if (lastJudgment?.kind === 'perfect' && !fired.has(`perfect:${lastJudgment.beat}`)) {
      fired.add(`perfect:${lastJudgment.beat}`);
      fx.stars(meJoints.racketHead.x, meJoints.racketHead.y);
    }
    match.points.forEach((p, i) => {
      if ((p.reason === 'winner' || p.reason === 'power') && beat >= p.beat && !fired.has(`point:${i}`)) { fired.add(`point:${i}`); fx.shake(24); }
    });
  }

  return {
    resize: stage.resize,
    draw({ match, beat, handedness, swingBeats, lastJudgment, labels = null, tutorial = null }) {
      const now = performance.now();
      fx.update(Math.min(0.1, (now - lastWall) / 1000));
      lastWall = now;
      stage.begin();
      const off = fx.offset();
      ctx.save();
      ctx.translate(off.x, off.y);
      drawCourt(ctx);
      let me = null, meJoints = null;
      for (const id of DRAW_ORDER) {
        if (!match.players.includes(id)) continue;
        const st = actorState(id, beat, match, { swingBeats });
        const pose = poseAt(st.motion, st.motionBeat, { swingBeat: st.swingBeat });
        let footFlash = null;
        if (id === 'me' && st.shot) {
          for (const f of footSteps(st.motion)) if (st.motionBeat >= f.beat && st.motionBeat < f.beat + 0.5) footFlash = { foot: f.foot, age: st.motionBeat - f.beat };
        }
        const joints = drawCharacter(ctx, {
          x: st.x, facing: st.facing, pose, palette: PALETTES[id], handedness: id === 'me' ? handedness : 'right',
          isMe: id === 'me', expression: expressionFor(id, match, beat, lastJudgment), footFlash, tag: labels?.[id] ?? null,
        });
        if (id === 'me') { me = st; meJoints = joints; }
      }
      drawShuttle(ctx, shuttleState(match, beat, { contactAt: (id, b) => contactAt(match, id, b) }), trail);
      triggers(match, beat, me, meJoints, lastJudgment);
      fx.draw(ctx);
      ctx.restore();
      drawHud(ctx, hudView({ match, beat, handedness, lastJudgment, tutorial }), { mode: match.mode, judgeAt: { x: meJoints.head.x + 40, y: meJoints.head.y - 150 }, tutorial });
      stage.end();
    },
  };
}
