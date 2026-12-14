// 경기 엔진. 사람(humans)의 판정(resolvePlayer)이 들어올 때만 진행한다.
// 컴퓨터가 받는 공은 바로 처리해서, 다음 "사람이 받을 공"이나 득점이 나올 때까지 미리 만든다.
// 모든 공은 만들어질 때 "돌려칠 때의 계획(next: 공 종류·받는 사람·결정타)"을 미리 정한다.
// 그래서 여러 휴대폰이 같은 시드로 같은 판정 순서를 받으면 똑같은 경기가 되고, 다음 공을 미리 알 수 있다.
// 선수 이름(me/partner/opp1/opp2)과 팀(us/them)은 절대 자리 이름이다. 화면에서는 render/perspective.js가 보는 사람 기준으로 바꾼다.
import { CONFIG } from '../config.js';
import { createRng } from './rng.js';
import { MOTION_BEATS, receiveMotionFor, flightsFrom } from './motions.js';

const TEAM = { me: 'us', partner: 'us', opp1: 'them', opp2: 'them' };
const SLOTS = { us: ['me', 'partner'], them: ['opp1', 'opp2'] };
const MOTIONS = ['highClear', 'smash', 'underClear', 'push', 'hairpin'];

export function teamOf(id) {
  return TEAM[id];
}

export function otherTeam(team) {
  return team === 'us' ? 'them' : 'us';
}

// 복식에서 사람 한 명 + 컴퓨터 한 명인 팀의 공을 누가 받을지. 찬스 강제면 사람, 컴퓨터는 연속 maxPartnerStreak번까지.
export function chooseUsReceiver({ rng, partnerStreak, forced, config }) {
  if (forced) return 'me';
  if (partnerStreak >= config.doubles.maxPartnerStreak) return 'me';
  return rng() < config.doubles.playerReceiveProb ? 'me' : 'partner';
}

const emptyStats = () => Object.fromEntries(MOTIONS.map((m) => [m, { perfect: 0, good: 0, miss: 0 }]));

class Match {
  #rng;
  #rallyHits = 0;
  #runs = { us: { who: null, n: 0 }, them: { who: null, n: 0 } };
  #oppServes = 0;
  #base = 0;
  #perHit = 0;
  #maxBpm = 0;
  #nextId = 1;
  #streak = { us: 0, them: 0 };
  #chance = { us: false, them: false };
  #steer;

  constructor({ mode, seed, config, humans, steer }) {
    this.mode = mode;
    this.config = config;
    this.#rng = createRng(seed);
    this.#steer = steer;
    this.players = mode === 'doubles' ? ['me', 'partner', 'opp1', 'opp2'] : ['me', 'opp1'];
    this.humans = new Set(humans.filter((h) => this.players.includes(h)));
    this.shots = [];
    this.points = [];
    this.tempoEvents = [];
    this.chanceEvents = [];
    this.score = { us: 0, them: 0 };
    this.servingTeam = 'them';
    this.rally = 0;
    this.over = false;
    this.winner = null;
    this.endBeat = null;
    this.statsBy = Object.fromEntries(this.players.map((p) => [p, emptyStats()]));
  }

  // 혼자 하는 경기(me 기준) 호환용
  get stats() { return this.statsBy.me; }
  get streak() { return this.#streak.us; }
  get chance() { return this.#chance.us; }
  streakOf(team) { return this.#streak[team]; }
  chanceOf(team) { return this.#chance[team]; }

  start(beat = 0) {
    this.#startRally(beat + this.config.flow.introBeats, beat);
  }

  // 사람이 받을 차례인 공. id를 주면 그 사람의 공일 때만.
  pendingShot(id = null) {
    const s = this.shots[this.shots.length - 1];
    if (!s || s.result !== null || !this.humans.has(s.receiver)) return null;
    return id === null || s.receiver === id ? s : null;
  }

  resolvePlayer(result, id = 'me') {
    const s = this.pendingShot(id);
    if (!s) return false;
    // 강타는 '완벽'으로만 막을 수 있다.
    if (s.power && result === 'good') result = 'miss';
    s.result = result;
    this.statsBy[s.receiver][s.receiveMotion][result]++;
    if (result === 'miss') this.#score(otherTeam(teamOf(s.receiver)), s.receiveBeat, s.power ? 'power' : 'miss');
    else {
      // 찬스 공격(결정타·강타)을 '좋아'로 치면 찬스가 사라진다.
      if ((s.next?.winner || s.next?.power) && result !== 'perfect') {
        const team = teamOf(s.receiver);
        this.#streak[team] = 0;
        this.#chance[team] = false;
      }
      s.next = returnPlanFor(s, result);
      this.#hit(s);
    }
    return true;
  }

  scoreAt(beat) {
    const r = { us: 0, them: 0 };
    for (const p of this.points) if (p.beat <= beat) r[p.team]++;
    return r;
  }

  #startRally(serveBeat, tempoBeat) {
    this.rally++;
    this.#rallyHits = 0;
    this.#streak = { us: 0, them: 0 };
    this.#chance = { us: false, them: false };
    this.#runs = { us: { who: null, n: 0 }, them: { who: null, n: 0 } };
    const t = this.config.tempo;
    // 템포 기준 점수: 앞선 팀의 점수
    const points = Math.max(this.score.us, this.score.them);
    // 사람끼리 경기는 versus 규칙: 타격마다 빨라지는 폭은 maxPerHitBpm까지만 커지고, 최고 템포가 점수마다 조금씩 오른다.
    const versus = this.humans.size > 1 ? t.versus : null;
    this.#maxBpm = versus ? (versus.maxBpm ?? t.maxBpm) + (versus.maxBpmPerPoint ?? 0) * points : t.maxBpm;
    this.#base = Math.min(this.#maxBpm, t.startBpm + (versus?.perPointBpm ?? t.perPointBpm) * points);
    this.#perHit = Math.min(versus?.maxPerHitBpm ?? Infinity, t.perHitBpm + (t.perHitPerPointBpm ?? 0) * points);
    this.tempoEvents.push({ beat: tempoBeat, bpm: this.#base });
    const server = this.#server();
    const receiver = this.#receiver(otherTeam(teamOf(server)), false);
    this.#advance(this.#makeShot({ hitter: server, motion: 'serve', hitBeat: serveBeat, flight: 'long', receiver, winner: false, power: false }));
  }

  #server() {
    if (this.servingTeam === 'us') return 'me';
    if (this.mode !== 'doubles') return 'opp1';
    return this.#oppServes++ % 2 === 0 ? 'opp1' : 'opp2';
  }

  #receiver(team, forced) {
    if (this.mode !== 'doubles') return SLOTS[team][0];
    const [a, b] = SLOTS[team];
    const humans = [a, b].filter((p) => this.humans.has(p));
    const run = this.#runs[team];
    let r;
    if (humans.length === 1) {
      // 사람 한 명 + 컴퓨터: 사람 쪽으로 기울이고, 컴퓨터는 연속 maxPartnerStreak번까지
      const human = humans[0];
      const cpu = human === a ? b : a;
      const cpuStreak = run.who === cpu ? run.n : 0;
      r = chooseUsReceiver({ rng: this.#rng, partnerStreak: cpuStreak, forced, config: this.config }) === 'me' ? human : cpu;
    } else if (humans.length === 2) {
      // 사람 둘: 반반, 한 사람이 연속 maxPartnerStreak번까지
      r = this.#rng() < 0.5 ? a : b;
      if (run.who === r && run.n >= this.config.doubles.maxPartnerStreak) r = r === a ? b : a;
    } else {
      r = this.#rng() < 0.5 ? a : b;
    }
    this.#runs[team] = { who: r, n: run.who === r ? run.n + 1 : 1 };
    return r;
  }

  // 공 s를 받는 사람이 돌려칠 때의 계획. s가 만들어질 때 정하며, 그 사이에 바뀌는 상태가 없어 결과가 같다.
  #plan(s) {
    const hitter = s.receiver;
    const motion = s.receiveMotion;
    const team = teamOf(hitter);
    const other = otherTeam(team);
    const hitNo = this.#rallyHits + 1;
    const attack = this.humans.has(hitter) && this.#chance[team] && (motion === 'smash' || motion === 'push');
    const flight = this.#flight(motion, team, hitNo);
    const forced = this.#chance[other] && motion === 'highClear';
    const receiver = this.#receiver(other, forced);
    // 찬스 공격: 컴퓨터가 받으면 결정타(못 받음), 사람이 받으면 강타('완벽'으로만 막음).
    const winner = attack && !this.humans.has(receiver);
    const power = attack && this.humans.has(receiver);
    // 강타를 막으면 언제나 힘없이 뜬다.
    if (s.power) return { flight: this.#rng() < 0.5 ? 'mid' : 'short', receiver, winner, power };
    // 사람끼리는 '좋아'여도 공이 바뀌지 않는다: 치는 사람의 판정을 받는 사람 휴대폰이 제때 알 수 없어서,
    // 다른 사람 화면은 언제나 이 계획대로 미리 그린다.
    const versus = this.humans.size > 1;
    // 혼자 할 때 '좋아'로 칠 때 힘없이 뜨는 공의 종류도 미리 정해 둔다. 헤어핀은 살짝 떠서 상대가 푸쉬(short).
    const weak = !versus && (attack || (this.config.rally.pressureOnGood && (motion === 'underClear' || motion === 'hairpin')));
    if (!weak) return { flight, receiver, winner, power };
    return { flight, receiver, winner, power, weakFlight: motion === 'hairpin' ? 'short' : this.#rng() < 0.5 ? 'mid' : 'short' };
  }

  #makeShot({ hitter, motion, hitBeat, flight, receiver, winner, power }) {
    const receiveMotion = receiveMotionFor(flight);
    const shot = {
      id: this.#nextId++, rally: this.rally, hitter, team: teamOf(hitter), motion, hitBeat, flight,
      receiver, receiveMotion, receiveBeat: hitBeat + MOTION_BEATS[receiveMotion], winner, power, result: null, next: null,
    };
    this.shots.push(shot);
    if (!winner) shot.next = this.#plan(shot);
    return shot;
  }

  // 결정타면 받는 사람이 누구든 못 받는다. 받는 사람이 컴퓨터면 바로 처리한다.
  #advance(shot) {
    if (shot.winner) {
      shot.result = 'whiff';
      this.#score(shot.team, shot.receiveBeat, 'winner');
      return;
    }
    if (this.humans.has(shot.receiver)) return;
    shot.result = 'auto';
    this.#hit(shot);
  }

  // prev를 받은 사람이 성공해서, 미리 정한 계획대로 새 공을 친다.
  #hit(prev) {
    const hitter = prev.receiver;
    const hitBeat = prev.receiveBeat;
    const team = teamOf(hitter);
    this.#rallyHits++;
    this.tempoEvents.push({ beat: hitBeat + 1, bpm: Math.min(this.#maxBpm, this.#base + this.#perHit * this.#rallyHits) });
    // 찬스까지의 연속 기록은 사람의 '완벽'만 센다('좋아'는 세지 않지만 기록을 없애지도 않음).
    if (this.humans.has(hitter) && prev.result === 'perfect') {
      this.#streak[team]++;
      if (this.#streak[team] >= this.config.rally.chanceStreak && !this.#chance[team]) {
        this.#chance[team] = true;
        this.chanceEvents.push({ beat: hitBeat + 1, team });
      }
    }
    const { flight, receiver, winner, power } = prev.next;
    // 강타를 치면 찬스를 쓴 것이다.
    if (power) {
      this.#streak[team] = 0;
      this.#chance[team] = false;
    }
    this.#advance(this.#makeShot({ hitter, motion: prev.receiveMotion, hitBeat, flight, receiver, winner, power }));
  }

  #flight(motion, team, hitNo) {
    if (motion === 'hairpin') return this.#rng() < this.config.shots.hairpinRepeat ? 'net' : 'netLift';
    if (motion !== 'highClear') return flightsFrom(motion)[0];
    const steered = this.#steer?.({ team, motion, hitNo });
    if (steered) return steered;
    if (hitNo <= this.config.shots.warmupHits) return 'long';
    if (this.#chance[otherTeam(team)]) return this.#rng() < 0.5 ? 'mid' : 'short';
    // 네 값을 합으로 나눈 비율로 쓴다(합이 1이 아니어도 된다).
    const { long, mid, short, drop } = this.config.shots.mix;
    const r = this.#rng() * (long + mid + short + drop);
    if (r < long) return 'long';
    if (r < long + mid) return 'mid';
    if (r < long + mid + short) return 'short';
    return 'drop';
  }

  #score(team, beat, reason) {
    this.points.push({ team, beat, reason });
    this.score[team]++;
    this.servingTeam = team;
    this.#streak = { us: 0, them: 0 };
    this.#chance = { us: false, them: false };
    if (this.score[team] >= this.config.match.targetPoints) {
      this.over = true;
      this.winner = team;
      this.endBeat = beat;
      return;
    }
    const f = this.config.flow;
    const serveBeat = Math.ceil((beat + f.pointBeats + f.resetBeats) / f.beatsPerBar) * f.beatsPerBar;
    this.#startRally(serveBeat, serveBeat - f.beatsPerBar);
  }
}

// 공 s를 result(완벽·좋아)로 돌려칠 때 실제로 나갈 공(못 막으면 null). 경기 엔진과 화면 미리 보기가 같이 쓴다.
// 강타는 '완벽'으로만 막고, 막으면 힘없이 뜬다(계획에 이미 들어 있음).
// '좋아'면 찬스 공격(결정타·강타)이 보통 공이 되고, 혼자 할 때는 계획해 둔 힘없이 뜨는 공(weakFlight)으로 바뀐다
// (찬스 공격을 '좋아'로 칠 때, 스매시·푸쉬를 언더 클리어 '좋아'로 받을 때).
export function returnPlanFor(s, result) {
  const n = s.next;
  if (!n || (result !== 'perfect' && result !== 'good')) return null;
  if (s.power && result !== 'perfect') return null;
  if (result === 'perfect') return { flight: n.flight, receiver: n.receiver, winner: n.winner, power: n.power };
  return { flight: n.weakFlight ?? n.flight, receiver: n.receiver, winner: false, power: false };
}

export function createMatch({ mode = 'singles', seed = 1, config = CONFIG, humans = ['me'], steer = null } = {}) {
  return new Match({ mode, seed, config, humans, steer });
}
