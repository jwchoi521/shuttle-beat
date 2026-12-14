// 방·대기실·경기 진행(서버 쪽). 소켓과 분리된 순수 로직이라 테스트할 수 있다.
// 서버도 같은 경기 엔진을 돌려 판정 순서를 정하고(권한), 시간 초과·나간 사람의 공을 처리한다.
import { CONFIG } from '../src/config.js';
import { createMatch } from '../src/core/match.js';
import { TempoMap, syncTempo } from '../src/core/tempoMap.js';

const SLOT_ORDER = { singles: ['me', 'opp1'], doubles: ['me', 'opp1', 'partner', 'opp2'] };
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const START_DELAY_MS = 3500;
const RESULTS = new Set(['perfect', 'good', 'miss']);

export function createRooms({ now = () => Date.now(), random = Math.random, emit, config = CONFIG }) {
  const rooms = new Map();
  const roomOfClient = new Map();

  const newCode = () => {
    for (;;) {
      let c = '';
      for (let i = 0; i < 4; i++) c += LETTERS[Math.floor(random() * LETTERS.length)];
      if (!rooms.has(c)) return c;
    }
  };

  const state = (room) => ({
    code: room.code,
    mode: room.mode,
    phase: room.phase,
    host: room.members.get(room.hostId)?.slot ?? null,
    players: [...room.members.values()].map(({ slot, name, ready, connected }) => ({ slot, name, ready, connected })),
  });
  const broadcast = (room) => emit(room.code, 'room:state', state(room));

  function create({ clientId, name, mode, code: fixed = null }) {
    leave(clientId);
    const code = fixed ? String(fixed).toUpperCase() : newCode();
    // 2대2는 없앴다: 방은 언제나 1대1(예전 화면이 2대2를 요청해도).
    const room = { code, mode: 'singles', phase: 'lobby', hostId: clientId, members: new Map(), game: null };
    room.members.set(clientId, { slot: 'me', name: cleanName(name, 'me'), ready: false, connected: true });
    rooms.set(code, room);
    roomOfClient.set(clientId, code);
    broadcast(room);
    return { code, slot: 'me' };
  }

  function join({ clientId, code, name }) {
    const room = rooms.get(String(code ?? '').trim().toUpperCase());
    if (!room) return { error: '방을 찾을 수 없어요' };
    if (room.phase !== 'lobby') return { error: '이미 경기 중이에요' };
    const taken = new Set([...room.members.values()].map((m) => m.slot));
    const slot = SLOT_ORDER[room.mode].find((s) => !taken.has(s));
    if (!slot) return { error: '방이 가득 찼어요' };
    leave(clientId);
    room.members.set(clientId, { slot, name: cleanName(name, slot), ready: false, connected: true });
    roomOfClient.set(clientId, room.code);
    broadcast(room);
    return { code: room.code, slot };
  }

  function setReady(clientId, ready = true) {
    const room = rooms.get(roomOfClient.get(clientId));
    const m = room?.members.get(clientId);
    if (!m || room.phase !== 'lobby') return;
    m.ready = ready;
    broadcast(room);
  }

  function start(clientId) {
    const room = rooms.get(roomOfClient.get(clientId));
    if (!room) return { error: '방이 없어요' };
    if (room.hostId !== clientId) return { error: '방장만 시작할 수 있어요' };
    if (room.phase !== 'lobby') return { error: '이미 경기 중이에요' };
    const members = [...room.members.values()];
    if (!members.every((m) => m.ready)) return { error: '모두 준비가 끝나야 시작할 수 있어요' };
    const seed = Math.floor(random() * 2 ** 31) || 1;
    const humans = members.map((m) => m.slot);
    for (const m of members) m.away = false;
    const startAt = now() + START_DELAY_MS;
    const match = createMatch({ mode: room.mode, seed, humans, config });
    match.start(0);
    const tempoMap = new TempoMap({ beat: 0, time: startAt / 1000, bpm: config.tempo.startBpm });
    room.game = { match, tempoMap, applied: syncTempo(tempoMap, match.tempoEvents, 0) };
    room.phase = 'playing';
    const names = Object.fromEntries(members.map((m) => [m.slot, m.name]));
    emit(room.code, 'match:start', { seed, mode: room.mode, humans, startAt, names });
    broadcast(room);
    autoResolve(room);
    return {};
  }

  function apply(room, shot, result) {
    const g = room.game;
    g.match.resolvePlayer(result, shot.receiver);
    g.applied = syncTempo(g.tempoMap, g.match.tempoEvents, g.applied);
    emit(room.code, 'match:judgment', { shotId: shot.id, slot: shot.receiver, result });
  }

  const memberBySlot = (room, slot) => [...room.members.values()].find((m) => m.slot === slot);

  // 나간 사람이 받을 공은 바로 성공 처리해서 경기가 멈추지 않게 한다.
  function autoResolve(room) {
    for (let i = 0; i < 1000; i++) {
      const p = room.game?.match.pendingShot();
      if (!p || memberBySlot(room, p.receiver)?.connected) return;
      apply(room, p, 'good');
    }
  }

  function judgment(clientId, { shotId, result } = {}) {
    const room = rooms.get(roomOfClient.get(clientId));
    const m = room?.members.get(clientId);
    if (!m || room.phase !== 'playing' || !RESULTS.has(result)) return;
    const p = room.game.match.pendingShot();
    if (!p || p.id !== shotId || p.receiver !== m.slot) return;
    apply(room, p, result);
    autoResolve(room);
  }

  // 경기 중 화면을 벗어나면(앱 전환·화면 끔) 휴대폰이 알려 온다. 그동안 그 사람의 공은 시간 초과를 기다리지 않고,
  // 평소 휴대폰이 스스로 실패를 보내는 시각(HIT + 반 박)에 실패로 처리한다(상대 화면의 음악·공이 늦지 않게).
  function away(clientId, isAway = true) {
    const m = rooms.get(roomOfClient.get(clientId))?.members.get(clientId);
    if (m) m.away = isAway;
  }

  function leave(clientId) {
    const code = roomOfClient.get(clientId);
    const room = rooms.get(code);
    roomOfClient.delete(clientId);
    if (!room) return;
    if (room.phase === 'playing') {
      const m = room.members.get(clientId);
      if (m) m.connected = false;
      if (![...room.members.values()].some((x) => x.connected)) { rooms.delete(code); return; }
      if (room.hostId === clientId) room.hostId = [...room.members].find(([, x]) => x.connected)[0];
      broadcast(room);
      autoResolve(room);
      return;
    }
    room.members.delete(clientId);
    if (room.members.size === 0) { rooms.delete(code); return; }
    if (room.hostId === clientId) room.hostId = room.members.keys().next().value;
    broadcast(room);
  }

  // 시간 초과(탭 소식이 오지 않음)와 경기 끝 처리. 서버에서 주기적으로 부른다.
  function tick() {
    const t = now();
    for (const room of rooms.values()) {
      if (room.phase !== 'playing') continue;
      const { match, tempoMap } = room.game;
      const p = match.pendingShot();
      if (p) {
        const beatMs = 60000 / tempoMap.bpmAt(p.receiveBeat);
        const deadline = memberBySlot(room, p.receiver)?.away
          ? tempoMap.timeAt(p.receiveBeat + config.judge.nearBeats) * 1000
          : tempoMap.timeAt(p.receiveBeat) * 1000 + beatMs + 500;
        if (t > deadline) { apply(room, p, 'miss'); autoResolve(room); }
      }
      if (match.over && t > tempoMap.timeAt(match.endBeat + config.flow.resultDelayBeats) * 1000 + 2000) {
        room.phase = 'lobby';
        room.game = null;
        for (const [id, m] of room.members) if (!m.connected) { room.members.delete(id); }
        if (!room.members.has(room.hostId)) room.hostId = room.members.keys().next().value;
        // 다시 할 때 슬롯이 비어 있으면 새로 들어올 수 있다. 튜토리얼은 다시 하지 않으므로 준비 상태는 유지.
        broadcast(room);
      }
    }
  }

  return { create, join, setReady, start, judgment, away, leave, tick, roomOf: (clientId) => roomOfClient.get(clientId) };
}

function cleanName(name, slot) {
  const n = String(name ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 8);
  return n || { me: 'P1', opp1: 'P2', partner: 'P3', opp2: 'P4' }[slot];
}
