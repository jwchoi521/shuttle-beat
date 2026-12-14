// Cloudflare Worker: 게임 화면 파일(dist)을 내보내고, /ws 연결은 방 코드별 Durable Object(Room)로 넘긴다.
// 방 하나 = Durable Object 하나. 방·판정 로직은 server/rooms.js를 그대로 쓴다.
// 주고받는 메시지(JSON):
//   휴대폰 → 서버: {t:'ping', id} {t:'ready', ready} {t:'start', id} {t:'judgment', shotId, result} {t:'leave'}
//   서버 → 휴대폰: {t:'joined', code, slot} {t:'error', message} {t:'pong', id, server}
//                  {t:'ack', id, error?} {t:'state', d} {t:'start', d} {t:'judgment', d}
import { createRooms } from '../server/rooms.js';

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const EVENT = { 'room:state': 'state', 'match:start': 'start', 'match:judgment': 'judgment' };

const randomCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/health') return Response.json({ ok: true });
    if (url.pathname !== '/ws') return env.ASSETS.fetch(request);
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('websocket only', { status: 426 });

    let code = (url.searchParams.get('room') ?? '').toUpperCase();
    if (url.searchParams.has('create')) {
      // 새 방: 비어 있는 코드를 찾아 그 Durable Object에 미리 자리를 잡는다.
      code = null;
      for (let i = 0; i < 6 && !code; i++) {
        const c = randomCode();
        const res = await env.ROOMS.get(env.ROOMS.idFromName(c)).fetch('https://room/claim', { method: 'POST' });
        if (res.ok) code = c;
      }
      if (!code) return new Response('no free room', { status: 503 });
    } else if (!/^[A-Z]{4}$/.test(code)) {
      return new Response('bad room code', { status: 400 });
    }
    const target = new URL(request.url);
    target.searchParams.set('room', code);
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(new Request(target, request));
  },
};

export class Room {
  constructor() {
    this.sockets = new Map();
    this.claimedAt = 0;
    this.timer = null;
    this.rooms = createRooms({ emit: (_code, event, payload) => this.broadcast({ t: EVENT[event], d: payload }) });
  }

  broadcast(msg) {
    const text = JSON.stringify(msg);
    for (const ws of this.sockets.values()) {
      try { ws.send(text); } catch { /* 닫힌 연결 */ }
    }
  }

  // 방 시계: 시간 초과·경기 끝 처리. 연결이 있는 동안만 돈다.
  updateTimer() {
    if (this.sockets.size && !this.timer) this.timer = setInterval(() => this.rooms.tick(), 100);
    if (!this.sockets.size && this.timer) { clearInterval(this.timer); this.timer = null; }
  }

  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/claim') {
      if (this.sockets.size || Date.now() - this.claimedAt < 30_000) return new Response('taken', { status: 409 });
      this.claimedAt = Date.now();
      return new Response('ok');
    }

    const pair = new WebSocketPair();
    const [client, ws] = Object.values(pair);
    ws.accept();
    const id = crypto.randomUUID();
    const send = (msg) => { try { ws.send(JSON.stringify(msg)); } catch { /* 닫힌 연결 */ } };
    const name = url.searchParams.get('name') ?? '';
    const code = url.searchParams.get('room');

    this.sockets.set(id, ws);
    const r = url.searchParams.has('create')
      ? this.rooms.create({ clientId: id, name, mode: url.searchParams.get('mode'), code })
      : this.rooms.join({ clientId: id, code, name });
    if (r.error) {
      this.sockets.delete(id);
      send({ t: 'error', message: r.error });
      ws.close(1000, 'rejected');
      return new Response(null, { status: 101, webSocket: client });
    }
    send({ t: 'joined', code: r.code, slot: r.slot });
    this.updateTimer();

    const gone = () => {
      if (!this.sockets.delete(id)) return;
      this.rooms.leave(id);
      this.updateTimer();
    };
    ws.addEventListener('message', (ev) => {
      let m;
      try { m = JSON.parse(ev.data); } catch { return; }
      if (m.t === 'ping') send({ t: 'pong', id: m.id, server: Date.now() });
      else if (m.t === 'ready') this.rooms.setReady(id, m.ready !== false);
      else if (m.t === 'start') send({ t: 'ack', id: m.id, ...this.rooms.start(id) });
      else if (m.t === 'judgment') this.rooms.judgment(id, m);
      else if (m.t === 'away') this.rooms.away(id, m.away !== false);
      else if (m.t === 'leave') { gone(); try { ws.close(1000, 'leave'); } catch { /* 이미 닫힘 */ } }
    });
    ws.addEventListener('close', gone);
    ws.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
}
