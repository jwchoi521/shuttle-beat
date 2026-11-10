// Web Audio 엔진: 컨텍스트, 음악/효과음 버스, 잠금 해제(iOS 포함), 지연 값.
import { createVoices } from './synth.js';

export function createAudioEngine() {
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC({ latencyHint: 'interactive' });
  const master = ctx.createGain();
  master.connect(ctx.destination);
  const music = ctx.createGain();
  music.gain.value = 0.45;
  music.connect(master);
  const sfx = ctx.createGain();
  sfx.gain.value = 1.0;
  sfx.connect(master);
  const voices = createVoices(ctx, { music, sfx });
  let unlocked = false;
  let muted = false;

  return {
    ctx,
    voices,
    async unlock() {
      try {
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
      } catch { /* 지원하지 않는 브라우저 */ }
      if (ctx.state !== 'running') await ctx.resume();
      if (!unlocked) {
        const src = ctx.createBufferSource();
        src.buffer = ctx.createBuffer(1, 1, 22050);
        src.connect(ctx.destination);
        src.start(0);
        unlocked = true;
      }
    },
    latency() {
      return (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
    },
    setMuted(m) {
      muted = m;
      master.gain.setValueAtTime(m ? 0 : 1, ctx.currentTime);
    },
    get muted() {
      return muted;
    },
    suspend() {
      return ctx.suspend();
    },
    resume() {
      return ctx.resume();
    },
  };
}
