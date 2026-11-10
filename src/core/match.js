// 경기 엔진. 플레이어 판정(resolvePlayer)이 들어올 때만 진행한다.
// 컴퓨터가 받는 공은 바로 처리해서, 다음 "내가 받을 공"이나 득점이 나올 때까지 미리 만든다.
import { CONFIG } from '../config.js';
import { createRng } from './rng.js';
import { MOTION_BEATS, receiveMotionFor, flightsFrom } from './motions.js';

const TEAM = { me: 'us', partner: 'us', opp1: 'them', opp2: 'them' };
const MOTIONS = ['highClear', 'smash', 'underClear', 'push'];

export function teamOf(id) {
  return TEAM[id];
}

// 복식에서 우리 편 공을 누가 받을지. 찬스 강제면 나, 파트너는 연속 maxPartnerStreak번까지.
export function chooseUsReceiver({ rng, partnerStreak, forced, config }) {
  if (forced) return 'me';
  if (partnerStreak >= config.doubles.maxPartnerStreak) return 'me';
  return rng() < config.doubles.playerReceiveProb ? 'me' : 'partner';
}

class Match {
  #rng;
  #rallyHits = 0;
  #partnerStreak = 0;
  #oppServes = 0;
  #base = 0;
  #nextId = 1;

  constructor({ mode, seed, config }) {
    this.mode = mode;
    this.config = config;
    this.#rng = createRng(seed);
    this.players = mode === 'doubles' ? ['me', 'partner', 'opp1', 'opp2'] : ['me', 'opp1'];
    this.shots = [];
    this.points = [];
    this.tempoEvents = [];
    this.chanceEvents = [];
    this.score = { us: 0, them: 0 };
    this.servingTeam = 'them';
    this.rally = 0;
    this.streak = 0;
    this.chance = false;
    this.over = false;
    this.winner = null;
    this.endBeat = null;
    this.stats = Object.fromEntries(MOTIONS.map((m) => [m, { perfect: 0, good: 0, miss: 0 }]));
  }

  start(beat = 0) {
    this.#startRally(beat + this.config.flow.introBeats, beat);
  }

  pendingShot() {
    const s = this.shots[this.shots.length - 1];
    return s && s.receiver === 'me' && s.result === null ? s : null;
  }

  resolvePlayer(result) {
    const s = this.pendingShot();
    if (!s) return false;
    s.result = result;
    this.stats[s.receiveMotion][result]++;
    if (result === 'miss') this.#score('them', s.receiveBeat, 'miss');
    else this.#hit(s);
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
    this.streak = 0;
    this.chance = false;
    this.#partnerStreak = 0;
    const t = this.config.tempo;
    this.#base = Math.min(t.maxBpm, t.startBpm + t.perPointBpm * this.points.length);
    this.tempoEvents.push({ beat: tempoBeat, bpm: this.#base });
    const server = this.#server();
    const receiver = this.#receiver(teamOf(server) === 'us' ? 'them' : 'us', false);
    this.#advance(this.#makeShot({ hitter: server, motion: 'serve', hitBeat: serveBeat, flight: 'long', receiver, winner: false }));
  }

  #server() {
    if (this.servingTeam === 'us') return 'me';
    if (this.mode !== 'doubles') return 'opp1';
    return this.#oppServes++ % 2 === 0 ? 'opp1' : 'opp2';
  }

  #receiver(team, forced) {
    if (this.mode !== 'doubles') return team === 'us' ? 'me' : 'opp1';
    if (team === 'them') return this.#rng() < 0.5 ? 'opp1' : 'opp2';
    const r = chooseUsReceiver({ rng: this.#rng, partnerStreak: this.#partnerStreak, forced, config: this.config });
    this.#partnerStreak = r === 'partner' ? this.#partnerStreak + 1 : 0;
    return r;
  }

  #makeShot({ hitter, motion, hitBeat, flight, receiver, winner }) {
    const receiveMotion = receiveMotionFor(flight);
    const side = receiveMotion === 'underClear' ? (this.#rng() < 0.5 ? 'fore' : 'back') : null;
    const shot = {
      id: this.#nextId++, rally: this.rally, hitter, team: teamOf(hitter), motion, hitBeat, flight,
      receiver, receiveMotion, receiveBeat: hitBeat + MOTION_BEATS[receiveMotion], side, winner, result: null,
    };
    this.shots.push(shot);
    return shot;
  }

  // 받는 사람이 컴퓨터면 바로 처리한다.
  #advance(shot) {
    if (shot.receiver === 'me') return;
    if (shot.winner) {
      shot.result = 'whiff';
      this.#score('us', shot.receiveBeat, 'winner');
      return;
    }
    shot.result = 'auto';
    this.#hit(shot);
  }

  // prev를 받은 사람이 성공해서 새 공을 친다.
  #hit(prev) {
    const hitter = prev.receiver;
    const motion = prev.receiveMotion;
    const hitBeat = prev.receiveBeat;
    const team = teamOf(hitter);
    const t = this.config.tempo;
    this.#rallyHits++;
    this.tempoEvents.push({ beat: hitBeat + 1, bpm: Math.min(t.maxBpm, this.#base + t.perHitBpm * this.#rallyHits) });
    const winner = hitter === 'me' && this.chance && (motion === 'smash' || motion === 'push');
    if (hitter === 'me') {
      this.streak++;
      if (this.streak >= this.config.rally.chanceStreak && !this.chance) {
        this.chance = true;
        this.chanceEvents.push({ beat: hitBeat + 1 });
      }
    }
    const flight = this.#flight(motion, team);
    const forced = this.chance && team === 'them' && motion === 'highClear';
    const receiver = this.#receiver(team === 'us' ? 'them' : 'us', forced);
    this.#advance(this.#makeShot({ hitter, motion, hitBeat, flight, receiver, winner }));
  }

  #flight(motion, team) {
    if (motion !== 'highClear') return flightsFrom(motion)[0];
    if (this.#rallyHits <= this.config.shots.warmupHits) return 'long';
    if (this.chance && team === 'them') return this.#rng() < 0.5 ? 'mid' : 'short';
    const r = this.#rng();
    const mix = this.config.shots.mix;
    if (r < mix.long) return 'long';
    if (r < mix.long + mix.mid) return 'mid';
    return 'short';
  }

  #score(team, beat, reason) {
    this.points.push({ team, beat, reason });
    this.score[team]++;
    this.servingTeam = team;
    this.streak = 0;
    this.chance = false;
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

export function createMatch({ mode = 'singles', seed = 1, config = CONFIG } = {}) {
  return new Match({ mode, seed, config });
}
