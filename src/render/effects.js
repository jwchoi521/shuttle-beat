// 먼지, 별, 화면 흔들림.
export function createEffects() {
  let parts = [];
  let shakePower = 0;
  return {
    dust(x, y) {
      for (let i = 0; i < 6; i++) {
        parts.push({ kind: 'dust', x, y, vx: (Math.random() - 0.5) * 160, vy: -Math.random() * 60, life: 0.45, age: 0, r: 8 + Math.random() * 8 });
      }
    },
    stars(x, y) {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        parts.push({ kind: 'star', x, y, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, life: 0.5, age: 0, r: 16 });
      }
    },
    shake(power) {
      shakePower = Math.max(shakePower, power);
    },
    update(dt) {
      for (const p of parts) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.9; p.vy *= 0.9; }
      parts = parts.filter((p) => p.age < p.life);
      shakePower = Math.max(0, shakePower - dt * 60);
    },
    offset() {
      if (shakePower <= 0) return { x: 0, y: 0 };
      return { x: (Math.random() - 0.5) * shakePower, y: (Math.random() - 0.5) * shakePower };
    },
    draw(ctx) {
      for (const p of parts) {
        const a = 1 - p.age / p.life;
        ctx.save();
        ctx.globalAlpha = a;
        if (p.kind === 'dust') {
          ctx.fillStyle = '#D9CDB4';
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + p.age * 2), 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.age * 8);
          ctx.fillStyle = '#FFD23F';
          ctx.strokeStyle = '#2B2340';
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let k = 0; k < 10; k++) {
            const rr = k % 2 ? p.r * 0.45 : p.r;
            const ang = (k / 10) * Math.PI * 2 - Math.PI / 2;
            ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
          }
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      }
    },
  };
}
