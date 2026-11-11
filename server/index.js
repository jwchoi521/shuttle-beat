// 서버: 화면 파일 제공 + 실시간 방(Socket.IO). `node server/index.js --dev`면 Vite 개발 서버를 함께 붙인다.
import express from 'express';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Server } from 'socket.io';
import { createRooms } from './rooms.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dev = process.argv.includes('--dev');
const port = Number(process.env.PORT) || 3000;

const app = express();
const http = createServer(app);
const io = new Server(http, { cors: { origin: false } });

const rooms = createRooms({ emit: (code, event, payload) => io.to(code).emit(event, payload) });
setInterval(() => rooms.tick(), 100);

app.get('/health', (_req, res) => res.json({ ok: true }));

io.on('connection', (socket) => {
  const enter = (r, ack) => {
    if (r.code) socket.join(r.code);
    ack?.(r);
  };
  socket.on('clock:ping', (ack) => typeof ack === 'function' && ack(Date.now()));
  socket.on('room:create', ({ name, mode } = {}, ack) => enter(rooms.create({ clientId: socket.id, name, mode }), ack));
  socket.on('room:join', ({ name, code } = {}, ack) => {
    const before = rooms.roomOf(socket.id);
    const r = rooms.join({ clientId: socket.id, code, name });
    if (r.code && before && before !== r.code) socket.leave(before);
    enter(r, ack);
  });
  socket.on('room:ready', ({ ready = true } = {}) => rooms.setReady(socket.id, ready));
  socket.on('room:start', (_payload, ack) => { const r = rooms.start(socket.id); ack?.(r); });
  socket.on('room:leave', () => {
    const code = rooms.roomOf(socket.id);
    rooms.leave(socket.id);
    if (code) socket.leave(code);
  });
  socket.on('match:judgment', (payload) => rooms.judgment(socket.id, payload));
  socket.on('disconnect', () => rooms.leave(socket.id));
});

if (dev) {
  const { createServer: createVite } = await import('vite');
  const vite = await createVite({ root, server: { middlewareMode: true, hmr: { server: http } }, appType: 'spa' });
  app.use(vite.middlewares);
} else {
  const dist = path.join(root, 'dist');
  app.use(express.static(dist));
  app.use((_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

http.listen(port, '0.0.0.0', () => {
  console.log(`셔틀 비트 서버: http://localhost:${port}`);
  for (const list of Object.values(networkInterfaces())) {
    for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal) console.log(`Phone: http://${a.address}:${port}`);
  }
});
