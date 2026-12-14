// 서버 연결(기본 WebSocket, 방 하나에 연결 하나): 방 만들기·참가·준비·시작, 판정 주고받기, 서버 시계 맞추기.
import { estimateOffset } from './clockSync.js';

export function connectNet() {
  const handlers = { state: new Set(), start: new Set(), judgment: new Set(), connection: new Set() };
  const waits = new Map();
  let ws = null;
  let nextId = 1;
  let samples = [];
  let offsetMs = 0;
  let lastState = null;

  const send = (msg) => {
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  };
  const request = (msg, timeoutMs = 5000) => new Promise((resolve) => {
    const id = nextId++;
    const timer = setTimeout(() => { waits.delete(id); resolve(null); }, timeoutMs);
    waits.set(id, (m) => { clearTimeout(timer); resolve(m); });
    send({ ...msg, id });
  });

  function dispatch(m) {
    if (m.t === 'state') { lastState = m.d; handlers.state.forEach((f) => f(m.d)); }
    else if (m.t === 'start') handlers.start.forEach((f) => f(m.d));
    else if (m.t === 'judgment') handlers.judgment.forEach((f) => f(m.d));
    else if ((m.t === 'pong' || m.t === 'ack') && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); }
  }

  // 방에 연결한다. 'joined'가 오면 {code, slot}, 거절되거나 끊기면 {error}.
  function open(params) {
    leave();
    samples = [];
    return new Promise((resolve) => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      const socket = new WebSocket(`${proto}://${location.host}/ws?${new URLSearchParams(params)}`);
      ws = socket;
      let settled = false;
      const settle = (r) => { if (!settled) { settled = true; resolve(r); } };
      socket.addEventListener('message', (ev) => {
        let m;
        try { m = JSON.parse(ev.data); } catch { return; }
        if (m.t === 'joined') { settle({ code: m.code, slot: m.slot }); handlers.connection.forEach((f) => f(true)); }
        else if (m.t === 'error') settle({ error: m.message });
        else dispatch(m);
      });
      socket.addEventListener('close', () => {
        settle({ error: '서버에 연결하지 못했어요' });
        if (ws === socket) { ws = null; handlers.connection.forEach((f) => f(false)); }
      });
    });
  }

  async function ping() {
    const sent = performance.now();
    const m = await request({ t: 'ping' }, 3000);
    if (!m) return;
    samples.push({ sent, received: performance.now(), server: m.server });
    if (samples.length > 12) samples = samples.slice(-12);
    offsetMs = estimateOffset(samples) ?? offsetMs;
  }

  function leave() {
    if (!ws) return;
    send({ t: 'leave' });
    try { ws.close(1000, 'leave'); } catch { /* 이미 닫힘 */ }
    ws = null;
    lastState = null;
  }

  return {
    get offsetMs() { return offsetMs; },
    get state() { return lastState; },
    async syncClock(n = 6) {
      for (let i = 0; i < n; i++) await ping();
      return offsetMs;
    },
    ping,
    create: (name, mode) => open({ create: '1', name, mode }),
    join: (code, name) => open({ room: String(code ?? '').toUpperCase(), name }),
    ready: (ready = true) => send({ t: 'ready', ready }),
    start: async () => (await request({ t: 'start' })) ?? { error: '응답이 없어요' },
    leave,
    sendJudgment: (shotId, result) => send({ t: 'judgment', shotId, result }),
    away: (isAway) => send({ t: 'away', away: isAway }),
    on(event, fn) {
      handlers[event].add(fn);
      return () => handlers[event].delete(fn);
    },
  };
}
