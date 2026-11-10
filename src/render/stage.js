// 1600×900 논리 화면을 실제 캔버스에 맞춰 확대하고 가운데 레터박스로 놓는다.
import { STAGE } from './layout.js';
import { ensureRoundRect } from './roundRect.js';

if (typeof CanvasRenderingContext2D !== 'undefined') ensureRoundRect(CanvasRenderingContext2D.prototype);
if (typeof OffscreenCanvasRenderingContext2D !== 'undefined') ensureRoundRect(OffscreenCanvasRenderingContext2D.prototype);

export function createStage(canvas) {
  const ctx = canvas.getContext('2d');
  let dpr = 1, scale = 1, ox = 0, oy = 0;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    scale = Math.min(w / STAGE.w, h / STAGE.h);
    ox = (w - STAGE.w * scale) / 2;
    oy = (h - STAGE.h * scale) / 2;
  }
  function begin() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#f3e2c2';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, STAGE.w, STAGE.h);
    ctx.clip();
  }
  function end() {
    ctx.restore();
  }
  resize();
  return { ctx, resize, begin, end };
}
