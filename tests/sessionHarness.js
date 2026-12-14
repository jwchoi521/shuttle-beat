// startSession을 Node에서 결정적으로 돌리기 위한 브라우저 흉내(테스트 파일마다 별도 프로세스라 전역 설정이 섞이지 않음).
export const LAT = 0.03;

export async function harness({ calibrationMs = 0, extra = {} } = {}) {
  let perf = 0;
  let audioT = 0;
  let suspended = false;
  const rafs = [];
  const intervals = [];
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx2d = new Proxy({}, {
    get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : /Gradient|Pattern/.test(String(k)) ? () => grad : noop),
    set: (t, k, v) => { t[k] = v; return true; },
  });
  globalThis.window = { devicePixelRatio: 1, innerWidth: 1600, innerHeight: 900, addEventListener: noop, removeEventListener: noop };
  const docListeners = {};
  globalThis.document = { visibilityState: 'visible', addEventListener: (n, f) => { docListeners[n] = f; }, removeEventListener: noop };
  Object.defineProperty(globalThis, 'performance', { value: { now: () => perf }, configurable: true });
  globalThis.requestAnimationFrame = (f) => { rafs.push(f); return rafs.length; };
  globalThis.cancelAnimationFrame = noop;
  globalThis.setInterval = (f) => { intervals.push(f); return intervals.length; };
  globalThis.clearInterval = noop;

  const listeners = {};
  const canvas = {
    clientWidth: 1600, clientHeight: 900, width: 0, height: 0, getContext: () => ctx2d,
    addEventListener: (n, f) => { listeners[n] = f; }, removeEventListener: noop,
  };
  const played = [];
  const voices = new Proxy({}, {
    get: (_, name) => (time, o) => {
      played.push({ name, time, o });
      return [{ stop() { played.push({ name: `STOP:${name}`, time }); } }];
    },
  });
  const ctxListeners = {};
  const ac = {
    state: 'running',
    get currentTime() { return audioT; },
    addEventListener: (n, f) => { ctxListeners[n] = f; },
    removeEventListener: noop,
  };
  const audio = {
    ctx: ac, voices, latency: () => LAT,
    suspend: async () => { suspended = true; ac.state = 'suspended'; },
    resume: async () => { suspended = false; ac.state = 'running'; },
    unlock: async () => { suspended = false; ac.state = 'running'; },
  };
  const { startSession } = await import('../src/game/session.js');
  const pauses = [];
  const s = startSession({
    canvas, audio, settings: { mode: 'singles', handedness: 'right', calibrationMs }, seed: 1, onEnd: noop,
    onPauseChange: (p) => pauses.push(p),
    ...extra,
  });
  const step = (dt) => {
    if (!suspended) audioT += dt;
    perf += dt * 1000;
    rafs.splice(0).forEach((g) => g());
    intervals.forEach((g) => g());
  };
  return {
    s, audio, ac, ctxListeners, played, listeners, pauses,
    setVisibility: (v) => { document.visibilityState = v; docListeners.visibilitychange?.(); },
    now: () => audioT,
    perf: () => perf,
    addPerf: (ms) => { perf += ms; },
    runTo: (t) => { while (audioT < t) step(0.016); },
    clicks: () => played.filter((e) => e.name === 'click').map((e) => e.time),
  };
}
