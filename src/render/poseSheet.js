// 자세 확인 화면(?poses): 동작별 키프레임과 타점을 한눈에.
import { STAGE } from './layout.js';
import { drawCharacter, PALETTES } from './character.js';
import { keyframesFor, contactPose } from './poses.js';
import { stepLabels, stepBeats } from '../core/motions.js';
import { INK } from './court.js';

const ROWS = [
  { motion: 'highClear', title: '하이 클리어' },
  { motion: 'smash', title: '스매시' },
  { motion: 'underClear', title: '언더 클리어' },
  { motion: 'push', title: '푸쉬' },
  { motion: 'hairpin', title: '헤어핀' },
];

export function drawPoseSheet(ctx, handedness) {
  ctx.fillStyle = '#FFF6E3';
  ctx.fillRect(0, 0, STAGE.w, STAGE.h);
  const scale = 0.3, rowH = 142, colW = 270, left = 260;
  ROWS.forEach((row, r) => {
    const base = 165 + r * rowH;
    ctx.fillStyle = INK;
    ctx.font = '30px Jua, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(row.title, 16, base - 60);
    ctx.strokeStyle = 'rgba(43,35,64,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, base); ctx.lineTo(STAGE.w, base); ctx.stroke();
    const labels = stepLabels(row.motion, handedness);
    const beats = stepBeats(row.motion);
    const poses = [...keyframesFor(row.motion).map((k) => k.pose), contactPose(row.motion)];
    poses.forEach((pose, c) => {
      const cx = left + c * colW;
      ctx.save();
      ctx.translate(cx, base);
      ctx.scale(scale, scale);
      ctx.translate(0, -STAGE.floorY);
      drawCharacter(ctx, { x: 0, facing: 1, pose, palette: PALETTES.me, handedness, isMe: true, marker: false });
      ctx.restore();
      ctx.fillStyle = INK;
      ctx.font = '24px Jua, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${beats[c]}박 ${labels[c]}`, cx + 20, base + 18);
    });
  });
}
