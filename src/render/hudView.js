// 화면 안내(HUD)에 보여 줄 내용(브라우저 API 없음).
import { stepLabels, stepBeats, footSteps, footSide, bannerText, MOTION_NAMES, MOTION_BEATS } from '../core/motions.js';

// 연습 안내 문구는 시작하고 이 박까지만 보인다(80BPM에서 약 4.5초).
export const TUTORIAL_HINT_BEATS = 6;

export const SIDE_COLORS = Object.freeze({ left: '#3A7BFF', right: '#FF4D4D' });

function activeShot(match, beat, receiver) {
  let cur = null;
  for (const s of match.shots) {
    if (s.hitBeat > beat) break;
    if (s.receiver === receiver && beat < s.receiveBeat + 0.5) cur = s;
  }
  return cur;
}

export function bpmAtBeat(match, beat) {
  let bpm = match.config.tempo.startBpm;
  for (const e of match.tempoEvents) if (e.beat <= beat) bpm = e.bpm;
  return bpm;
}

// 칸마다의 박(stepBeats) 기준: 지금 칸 = 지난 박 중 마지막 칸, 발 색 = 그 칸 박에 딛는 발.
function guideFor(shot, beat, handedness, active) {
  const beats = stepBeats(shot.receiveMotion);
  const colors = new Array(beats.length).fill(null);
  for (const f of footSteps(shot.receiveMotion)) colors[beats.indexOf(f.beat)] = SIDE_COLORS[footSide(f.foot, handedness)];
  const elapsed = beat - shot.hitBeat;
  let index = 0;
  for (let i = 0; i < beats.length; i++) if (beats[i] <= elapsed) index = i;
  return {
    labels: stepLabels(shot.receiveMotion, handedness),
    colors,
    index,
    active,
    hitRing: Math.max(0, Math.min(1, shot.receiveBeat - beat)),
  };
}

export function hudView({ match, beat, handedness, lastJudgment, tutorial = null }) {
  let banner = null;
  if (match.chanceEvents.some((c) => c.beat <= beat && beat < c.beat + 2)) banner = '찬스!';
  const mine = activeShot(match, beat, 'me');
  if (!banner && mine?.power && beat < mine.hitBeat + 1.5) banner = '강타! 완벽으로 막아요';
  if (!banner && mine && beat < mine.hitBeat + 1.5) banner = bannerText(mine.receiveMotion);
  let guide = null;
  if (mine) guide = guideFor(mine, beat, handedness, true);
  else if (match.mode === 'doubles') {
    const partner = activeShot(match, beat, 'partner');
    if (partner) guide = guideFor(partner, beat, handedness, false);
  }
  const judgment = lastJudgment && beat - lastJudgment.beat < 1 && beat >= lastJudgment.beat
    ? { text: lastJudgment.text, age: beat - lastJudgment.beat, kind: lastJudgment.kind }
    : null;
  const tutorialHint = tutorial && beat < TUTORIAL_HINT_BEATS && tutorial.target
    ? `지금 연습: ${MOTION_NAMES[tutorial.target]} · 위 버튼으로 다른 동작을 고를 수 있어요`
    : null;
  // 튜토리얼 박자 자: 헤어핀 HIT(1.5박)가 다른 앞 코트 동작 HIT(2박)보다 반 박 빠름을 보여 준다.
  const ruler = tutorial && mine?.receiveMotion === 'hairpin'
    ? { at: beat - mine.hitBeat, hit: MOTION_BEATS.hairpin, ghost: MOTION_BEATS.underClear }
    : null;
  return {
    tutorialHint,
    ruler,
    score: match.scoreAt(beat),
    bpm: bpmAtBeat(match, beat),
    streak: match.streak,
    chanceStreak: match.config.rally.chanceStreak,
    chance: match.chance,
    banner,
    guide,
    judgment,
  };
}
