// 서버 연결(Socket.IO): 방 만들기·참가·준비·시작, 판정 주고받기, 서버 시계 맞추기.
import { io } from 'socket.io-client';
import { estimateOffset } from './clockSync.js';

export function connectNet() {
  const socket = io({ transports: ['websocket', 'polling'] });
  const handlers = { state: new Set(), start: new Set(), judgment: new Set(), connection: new Set() };
  let samples = [];
  let offsetMs = 0;
  let lastState = null;

  socket.on('room:state', (s) => { lastState = s; handlers.state.forEach((f) => f(s)); });
  socket.on('match:start', (m) => handlers.start.forEach((f) => f(m)));
  socket.on('match:judgment', (j) => handlers.judgment.forEach((f) => f(j)));
  socket.on('connect', () => handlers.connection.forEach((f) => f(true)));
  socket.on('disconnect', () => handlers.connection.forEach((f) => f(false)));

  const call = (event, payload) => new Promise((resolve) => socket.emit(event, payload, resolve));

  async function ping() {
    const sent = performance.now();
    const server = await new Promise((resolve) => socket.timeout(3000).emit('clock:ping', (err, t) => resolve(err ? null : t)));
    if (server === null) return;
    samples.push({ sent, received: performance.now(), server });
    if (samples.length > 12) samples = samples.slice(-12);
    offsetMs = estimateOffset(samples) ?? offsetMs;
  }

  return {
    get offsetMs() { return offsetMs; },
    get state() { return lastState; },
    async syncClock(n = 6) {
      for (let i = 0; i < n; i++) await ping();
      return offsetMs;
    },
    ping,
    create: (name, mode) => call('room:create', { name, mode }),
    join: (code, name) => call('room:join', { code, name }),
    ready: (ready = true) => socket.emit('room:ready', { ready }),
    start: () => call('room:start', {}),
    leave: () => socket.emit('room:leave'),
    sendJudgment: (shotId, result) => socket.emit('match:judgment', { shotId, result }),
    on(event, fn) {
      handlers[event].add(fn);
      return () => handlers[event].delete(fn);
    },
    close: () => socket.close(),
  };
}
