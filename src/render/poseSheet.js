// 자세 확인 화면(?poses): 동작별 키프레임과 타점을 한눈에.
import { STAGE } from './layout.js';
import { drawCharacter, PALETTES } from './character.js';
import { keyframesFor, contactPose } from './poses.js';
import { stepLabels } from '../core/motions.js';
import { INK } from './court.js';

const ROWS = [
  { motion: 'highClear', side: null, title: '하이 클리어' },
  { motion: 'smash', side: null, title: '스매시' },
  { motion: 'underClear', side: 'fore', title: '언더 클리어(포)' },
  { motion: 'underClear', side: 'back', title: '언더 클리어(백)' },
  { motion: 'push', side: null, title: '푸쉬' },
];

export function drawPoseSheet(ctx, handedness) {
  ctx.fillStyle = '#FFF6E3';
  ctx.fillRect(0, 0, STAGE.w, STAGE.h);
  const scale = 0.33, rowH = 165, colW = 270, left = 260;
  ROWS.forEach((row, r) => {
    const base = 200 + r * rowH;
    ctx.fillStyle = INK;
    ctx.font = '30px Jua, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(row.title, 16, base - 60);
    ctx.strokeStyle = 'rgba(43,35,64,0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, base); ctx.lineTo(STAGE.w, base); ctx.stroke();
    const labels = stepLabels(row.motion, handedness);
    const poses = [...keyframesFor(row.motion, row.side).map((k) => k.pose), contactPose(row.motion, row.side)];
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
      ctx.fillText(`${c}박 ${labels[c]}`, cx + 20, base + 18);
    });
  });
}
