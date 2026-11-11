import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRooms } from '../server/rooms.js';
import { createMatch } from '../src/core/match.js';

function setup() {
  let t = 1_000_000;
  const sent = [];
  const rooms = createRooms({ now: () => t, random: (() => { let x = 0.1; return () => (x = (x * 9301 + 0.49297) % 1); })(), emit: (code, event, payload) => sent.push({ code, event, payload }) });
  return { rooms, sent, advance: (ms) => { t += ms; }, now: () => t, last: (event) => sent.filter((s) => s.event === event).at(-1)?.payload };
}

test('방 만들기와 참가: 단식은 me·opp1, 복식은 팀이 번갈아 채워진다', () => {
  const { rooms } = setup();
  const a = rooms.create({ clientId: 'a', name: '가', mode: 'doubles' });
  assert.match(a.code, /^[A-Z]{4}$/);
  assert.equal(a.slot, 'me');
  assert.equal(rooms.join({ clientId: 'b', code: a.code, name: '나' }).slot, 'opp1');
  assert.equal(rooms.join({ clientId: 'c', code: a.code.toLowerCase(), name: '다' }).slot, 'partner');
  assert.equal(rooms.join({ clientId: 'd', code: a.code, name: '라' }).slot, 'opp2');
  assert.ok(rooms.join({ clientId: 'e', code: a.code, name: '마' }).error);
  assert.ok(rooms.join({ clientId: 'f', code: 'ZZZZ', name: '바' }).error);
  const s = rooms.create({ clientId: 'g', name: '사', mode: 'singles' });
  assert.equal(rooms.join({ clientId: 'h', code: s.code, name: '아' }).slot, 'opp1');
  assert.ok(rooms.join({ clientId: 'i', code: s.code, name: '자' }).error);
});

test('방 코드를 정해서 만들 수 있다(Durable Object는 방 이름이 정해져 있음)', () => {
  const { rooms } = setup();
  assert.equal(rooms.create({ clientId: 'a', name: '가', mode: 'singles', code: 'QWER' }).code, 'QWER');
  assert.equal(rooms.join({ clientId: 'b', code: 'qwer', name: '나' }).slot, 'opp1');
});

test('경기 시작은 방장만, 모두 준비(튜토리얼 끝 또는 건너뛰기)했을 때', () => {
  const { rooms, last, now } = setup();
  const { code } = rooms.create({ clientId: 'a', name: '가', mode: 'singles' });
  rooms.join({ clientId: 'b', code, name: '나' });
  assert.ok(rooms.start('a').error);
  rooms.setReady('a'); rooms.setReady('b');
  assert.ok(rooms.start('b').error);
  assert.equal(rooms.start('a').error, undefined);
  const m = last('match:start');
  assert.deepEqual(m.humans.sort(), ['me', 'opp1']);
  assert.equal(m.startAt, now() + 3500);
  assert.deepEqual(m.names, { me: '가', opp1: '나' });
  assert.equal(last('room:state').phase, 'playing');
});

function started() {
  const env = setup();
  const { code } = env.rooms.create({ clientId: 'a', name: '가', mode: 'singles' });
  env.rooms.join({ clientId: 'b', code, name: '나' });
  env.rooms.setReady('a'); env.rooms.setReady('b');
  env.rooms.start('a');
  const ms = env.last('match:start');
  const client = createMatch({ mode: ms.mode, seed: ms.seed, humans: ms.humans }); client.start(0);
  return { ...env, code, ms, client };
}

test('판정은 받는 사람 것만 중계하고, 모두 같은 순서로 적용하면 같은 경기가 된다', () => {
  const { rooms, sent, client } = started();
  const p = client.pendingShot();
  assert.equal(p.receiver, 'me');
  rooms.judgment('b', { shotId: p.id, result: 'good' });
  rooms.judgment('a', { shotId: p.id + 5, result: 'good' });
  assert.equal(sent.filter((s) => s.event === 'match:judgment').length, 0);
  rooms.judgment('a', { shotId: p.id, result: 'perfect' });
  rooms.judgment('a', { shotId: p.id, result: 'perfect' });
  const js = sent.filter((s) => s.event === 'match:judgment').map((s) => s.payload);
  assert.deepEqual(js, [{ shotId: p.id, slot: 'me', result: 'perfect' }]);
  for (const j of js) client.resolvePlayer(j.result, j.slot);
  assert.equal(client.pendingShot().receiver, 'opp1');
});

test('탭이 오지 않으면 서버가 시간 초과로 실패 처리', () => {
  const { rooms, sent, advance, client } = started();
  const p = client.pendingShot();
  rooms.tick();
  assert.equal(sent.filter((s) => s.event === 'match:judgment').length, 0);
  advance(60_000);
  rooms.tick();
  const j = sent.filter((s) => s.event === 'match:judgment')[0].payload;
  assert.deepEqual(j, { shotId: p.id, slot: 'me', result: 'miss' });
});

test('경기 중 나간 사람의 공은 서버가 바로 성공 처리해 경기가 멈추지 않는다', () => {
  const { rooms, sent, client } = started();
  const p = client.pendingShot();
  rooms.leave('a');
  const j = sent.filter((s) => s.event === 'match:judgment')[0].payload;
  assert.deepEqual(j, { shotId: p.id, slot: 'me', result: 'good' });
});

test('대기실에서 방장이 나가면 다음 사람이 방장, 아무도 없으면 방이 사라진다', () => {
  const { rooms, last } = setup();
  const { code } = rooms.create({ clientId: 'a', name: '가', mode: 'singles' });
  rooms.join({ clientId: 'b', code, name: '나' });
  rooms.leave('a');
  assert.equal(last('room:state').host, 'opp1');
  rooms.leave('b');
  assert.ok(rooms.join({ clientId: 'c', code, name: '다' }).error);
});

test('경기가 끝나고 잠시 뒤 대기실로 돌아간다', () => {
  const { rooms, advance, last, client } = started();
  for (let i = 0; i < 50 && !client.over; i++) {
    const p = client.pendingShot();
    rooms.judgment(p.receiver === 'me' ? 'a' : 'b', { shotId: p.id, result: 'miss' });
    client.resolvePlayer('miss', p.receiver);
  }
  assert.equal(client.over, true);
  advance(120_000);
  rooms.tick();
  assert.equal(last('room:state').phase, 'lobby');
});
