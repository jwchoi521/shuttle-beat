// 배경과 코트(옆에서 본 모습). 단순한 면과 굵은 외곽선.
import { STAGE } from './layout.js';

export const INK = '#2B2340';

let cache = null;

function paint(ctx) {
  const { w, h, floorY, netX, netTopY, courtL, courtR } = STAGE;
  const sky = ctx.createLinearGradient(0, 0, 0, floorY);
  sky.addColorStop(0, '#FFE7B8');
  sky.addColorStop(1, '#FFF6E3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, floorY);

  // 동글동글한 구름
  ctx.fillStyle = '#FFFFFF';
  for (const [cx, cy, r] of [[230, 150, 46], [290, 135, 60], [355, 155, 42], [1180, 110, 40], [1240, 95, 56], [1300, 118, 38]]) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  }

  // 관중석 띠
  ctx.fillStyle = '#F7C873';
  ctx.fillRect(0, floorY - 150, w, 40);
  ctx.fillStyle = '#F2B65A';
  for (let x = 20; x < w; x += 70) { ctx.beginPath(); ctx.arc(x, floorY - 150, 22, Math.PI, 0); ctx.fill(); }

  // 바닥과 코트 선
  ctx.fillStyle = '#7CC68A';
  ctx.fillRect(0, floorY, w, h - floorY);
  ctx.fillStyle = '#5FAE70';
  ctx.fillRect(courtL, floorY, courtR - courtL, 26);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(courtL, floorY + 3); ctx.lineTo(courtR, floorY + 3);
  for (const x of [courtL, courtR]) { ctx.moveTo(x, floorY); ctx.lineTo(x, floorY + 26); }
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, floorY); ctx.lineTo(w, floorY); ctx.stroke();

  // 네트
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(netX - 10, netTopY, 20, floorY - netTopY);
  ctx.strokeStyle = 'rgba(43,35,64,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = netTopY + 14; y < floorY; y += 16) { ctx.moveTo(netX - 10, y); ctx.lineTo(netX + 10, y); }
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.fillRect(netX - 4, netTopY - 6, 8, floorY - netTopY + 6);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(netX - 16, netTopY - 10, 32, 16, 6); ctx.fill(); ctx.stroke();
}

export function drawCourt(ctx) {
  // 고정 배경은 오프스크린 캔버스에 한 번 그려 둔다.
  if (!cache && typeof OffscreenCanvas !== 'undefined') {
    cache = new OffscreenCanvas(STAGE.w, STAGE.h);
    paint(cache.getContext('2d'));
  }
  if (cache) ctx.drawImage(cache, 0, 0);
  else paint(ctx);
}
