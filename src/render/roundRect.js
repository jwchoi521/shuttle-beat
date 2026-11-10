// iOS 15 이하 Safari에는 CanvasRenderingContext2D.roundRect가 없다. 없을 때만 같은 경로를 그리는 함수를 채운다.
export function ensureRoundRect(proto) {
  if (!proto || typeof proto.roundRect === 'function') return;
  proto.roundRect = function roundRect(x, y, w, h, radius = 0) {
    const r0 = Array.isArray(radius) ? radius[0] ?? 0 : radius;
    const r = Math.max(0, Math.min(Number(r0) || 0, Math.abs(w) / 2, Math.abs(h) / 2));
    this.moveTo(x + r, y);
    this.arcTo(x + w, y, x + w, y + h, r);
    this.arcTo(x + w, y + h, x, y + h, r);
    this.arcTo(x, y + h, x, y, r);
    this.arcTo(x, y, x + w, y, r);
    this.closePath();
  };
}
