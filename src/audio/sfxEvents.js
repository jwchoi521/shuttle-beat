// 경기 상태에서 효과음 이벤트를 만든다(브라우저 API 없음). 설계 10절.
import { teamOf } from '../core/match.js';
import { MOTION_BEATS, footSide } from '../core/motions.js';

const stepSound = (foot, hand) => (footSide(foot, hand) === 'left' ? 'stepLeft' : 'stepRight');

export function sfxEvents(match, fromBeat, toBeat, handedness) {
  const out = [];
  const add = (beat, sound, gain) => {
    if (beat >= fromBeat && beat < toBeat) out.push({ beat, sound, gain });
  };
  for (const s of match.shots) {
    if (s.hitBeat >= toBeat) break;
    if (!(s.hitter === 'me' && s.motion !== 'serve')) {
      if (teamOf(s.receiver) === 'us') add(s.hitBeat, `cue_${s.flight}`, s.receiver === 'me' ? 1 : 0.5);
      else add(s.hitBeat, 'hit', 0.6);
    }
    const mine = s.receiver === 'me';
    const gain = mine ? 1 : 0.35;
    const hand = mine ? handedness : 'right';
    add(s.hitBeat, 'bounce', gain);
    add(s.hitBeat + 1, stepSound('other', hand), gain);
    if (MOTION_BEATS[s.receiveMotion] === 4) {
      add(s.hitBeat + 2, stepSound('racket', hand), gain);
      add(s.hitBeat + 3, s.receiveMotion === 'smash' ? 'jump' : 'whoosh', gain);
    }
  }
  for (const p of match.points) add(p.beat + 1, p.team === 'us' ? 'pointUs' : 'pointThem', 1);
  for (const c of match.chanceEvents) add(c.beat, 'chance', 1);
  if (match.endBeat !== null) add(match.endBeat + 4, 'fanfare', 1);
  return out.sort((a, b) => a.beat - b.beat);
}
