// 선수마다 지금 무슨 동작을 하고 어디에 있는지(박 기준, 브라우저 API 없음).
import { teamOf } from '../core/match.js';
import { MOTION_BEATS } from '../core/motions.js';
import { SPOT_X, spotForMotion, complementSpot, facingOf, toScreen } from './layout.js';
import { contactPoint, READY } from './poses.js';
import { solveSkeleton } from './skeleton.js';

const MATE = { me: 'partner', partner: 'me', opp1: 'opp2', opp2: 'opp1' };
const smooth = (t) => t * t * (3 - 2 * t);
const cache = new WeakMap();

// 선수별 이동 목록 [{start, end, to}]을 공 순서대로 만든다.
function buildMoves(match) {
  const doubles = match.mode === 'doubles';
  const moves = Object.fromEntries(match.players.map((p) => [p, []]));
  const add = (p, start, end, spot) => {
    if (moves[p]) moves[p].push({ start, end, to: SPOT_X[teamOf(p)][spot] });
  };
  for (const s of match.shots) {
    if (s.motion === 'serve') {
      for (const p of match.players) {
        const lead = p === s.hitter || p === s.receiver;
        add(p, s.hitBeat - 4, s.hitBeat - 2, !doubles || lead ? 'mid' : 'rear');
      }
    }
    const spot = spotForMotion(s.receiveMotion);
    // 2박에 걸쳐 자리로 간다. 헤어핀(1.5박)은 hit 전에 도착하도록 1.5박에.
    const end = s.hitBeat + Math.min(2, s.receiveBeat - s.hitBeat);
    add(s.receiver, s.hitBeat, end, spot);
    if (doubles) add(MATE[s.receiver], s.hitBeat, end, complementSpot(spot));
  }
  return moves;
}

function movesFor(match) {
  const hit = cache.get(match);
  if (hit && hit.count === match.shots.length) return hit.moves;
  const moves = buildMoves(match);
  cache.set(match, { count: match.shots.length, moves });
  return moves;
}

function xAt(match, playerId, beat) {
  let x = SPOT_X[teamOf(playerId)].mid;
  for (const m of movesFor(match)[playerId]) {
    if (beat >= m.end) { x = m.to; continue; }
    if (beat > m.start) x += (m.to - x) * smooth((beat - m.start) / (m.end - m.start));
    break;
  }
  return x;
}

export function actorState(playerId, beat, match, { swingBeats = new Map() } = {}) {
  const facing = facingOf(teamOf(playerId));
  const x = xAt(match, playerId, beat);
  let cur = null;
  for (const s of match.shots) {
    if (s.hitBeat > beat) break;
    if (s.receiver === playerId && beat < s.receiveBeat + 1) cur = s;
  }
  if (cur) {
    let swingBeat = null;
    if (playerId !== 'me') swingBeat = MOTION_BEATS[cur.receiveMotion];
    else if (swingBeats.has(cur.id)) swingBeat = swingBeats.get(cur.id) - cur.hitBeat;
    return { x, facing, motion: cur.receiveMotion, motionBeat: beat - cur.hitBeat, swingBeat, shot: cur };
  }
  const serve = match.shots.find((s) => s.motion === 'serve' && s.hitter === playerId && beat >= s.hitBeat - 2 && beat < s.hitBeat + 1);
  if (serve) return { x, facing, motion: 'serve', motionBeat: beat - serve.hitBeat, swingBeat: 0, shot: null };
  return { x, facing, motion: 'idle', motionBeat: 0, swingBeat: null, shot: null };
}

const READY_HEAD = solveSkeleton(READY).racketHead;

// 그 박에 이 선수가 치는 공의 타점(화면 좌표).
export function contactAt(match, playerId, beat) {
  const facing = facingOf(teamOf(playerId));
  const x = xAt(match, playerId, beat);
  let local = READY_HEAD;
  for (const s of match.shots) {
    if (s.receiver === playerId && s.receiveBeat === beat) { local = contactPoint(s.receiveMotion); break; }
    if (s.motion === 'serve' && s.hitter === playerId && s.hitBeat === beat) { local = contactPoint('serve'); break; }
  }
  return toScreen(local, x, facing);
}
