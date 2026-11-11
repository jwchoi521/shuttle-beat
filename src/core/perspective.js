// 보는 사람 기준 경기 보기. 경기 엔진은 절대 자리(me/partner/opp1/opp2, us/them)를 쓰고,
// 화면·소리·안내는 언제나 "보는 사람 = me, 그 팀 = us"로 그리므로 이 보기로 이름을 바꿔 준다.
// 다른 사람이 칠 차례인 공이 있으면, 그 사람이 돌려칠 공(계획)을 미리 붙여 보여 준다(projected).
// 온라인에서 내가 이미 쳤지만 서버 확인을 기다리는 공(localResult)도, 그 판정대로 나갈 공을 미리 보여 준다.
import { teamOf, otherTeam, returnPlanFor } from './match.js';
import { MOTION_BEATS, receiveMotionFor } from './motions.js';

const MATE = { me: 'partner', partner: 'me', opp1: 'opp2', opp2: 'opp1' };
const SLOTS = { us: ['me', 'partner'], them: ['opp1', 'opp2'] };

export function perspectiveMap(viewer) {
  const team = teamOf(viewer);
  const other = otherTeam(team);
  const [o1, o2] = SLOTS[other];
  return {
    ids: { [viewer]: 'me', [MATE[viewer]]: 'partner', [o1]: 'opp1', [o2]: 'opp2' },
    teams: { [team]: 'us', [other]: 'them' },
  };
}

export function perspective(match, viewer = 'me', { localResult = () => undefined } = {}) {
  const { ids, teams } = perspectiveMap(viewer);
  const myTeam = teamOf(viewer);
  const theirTeam = otherTeam(myTeam);
  const wrapped = new Map();
  const wrap = (s) => {
    let v = wrapped.get(s);
    if (!v) {
      v = {
        id: s.id, rally: s.rally, hitter: ids[s.hitter], team: teams[s.team], motion: s.motion, hitBeat: s.hitBeat,
        flight: s.flight, receiver: ids[s.receiver], receiveMotion: s.receiveMotion, receiveBeat: s.receiveBeat,
        winner: s.winner, power: s.power,
        get result() { return s.result; },
      };
      wrapped.set(s, v);
    }
    return v;
  };
  const project = (s, n) => {
    const receiveMotion = receiveMotionFor(n.flight);
    return {
      id: -s.id, rally: s.rally, hitter: ids[s.receiver], team: teams[teamOf(s.receiver)], motion: s.receiveMotion,
      hitBeat: s.receiveBeat, flight: n.flight, receiver: ids[n.receiver], receiveMotion,
      receiveBeat: s.receiveBeat + MOTION_BEATS[receiveMotion], winner: n.winner, power: n.power, result: null, projected: true,
    };
  };

  let shotsKey = '';
  let shotsList = [];
  const shots = () => {
    const src = match.shots;
    const last = src[src.length - 1];
    const waiting = last && last.result === null && last.next && match.humans.has(last.receiver);
    const mine = waiting && last.receiver === viewer ? localResult(last.id) : undefined;
    const plan = !waiting ? null : last.receiver !== viewer ? last.next : returnPlanFor(last, mine, match.config);
    const key = `${src.length}:${plan ? 1 : 0}:${mine ?? ''}`;
    if (key !== shotsKey) {
      shotsKey = key;
      shotsList = src.map(wrap);
      if (plan) shotsList.push(project(last, plan));
    }
    return shotsList;
  };

  let pointsKey = -1;
  let pointsList = [];
  let chanceKey = -1;
  let chanceList = [];

  return {
    viewer,
    mode: match.mode,
    config: match.config,
    get players() { return match.players.map((p) => ids[p]); },
    get humans() { return new Set([...match.humans].map((p) => ids[p])); },
    get shots() { return shots(); },
    get points() {
      if (pointsKey !== match.points.length) {
        pointsKey = match.points.length;
        pointsList = match.points.map((p) => ({ ...p, team: teams[p.team] }));
      }
      return pointsList;
    },
    get tempoEvents() { return match.tempoEvents; },
    get chanceEvents() {
      if (chanceKey !== match.chanceEvents.length) {
        chanceKey = match.chanceEvents.length;
        chanceList = match.chanceEvents.filter((c) => c.team === myTeam).map((c) => ({ ...c, team: 'us' }));
      }
      return chanceList;
    },
    get score() { return { us: match.score[myTeam], them: match.score[theirTeam] }; },
    scoreAt(beat) {
      const r = match.scoreAt(beat);
      return { us: r[myTeam], them: r[theirTeam] };
    },
    get streak() { return match.streakOf(myTeam); },
    get chance() { return match.chanceOf(myTeam); },
    get over() { return match.over; },
    get winner() { return match.winner ? teams[match.winner] : null; },
    get endBeat() { return match.endBeat; },
    get stats() { return match.statsBy[viewer]; },
    pendingShot() {
      const s = match.pendingShot(viewer);
      return s ? wrap(s) : null;
    },
    resolvePlayer(result) {
      return match.resolvePlayer(result, viewer);
    },
  };
}
