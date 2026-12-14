// 오리지널 배경 음악 패턴(다장조 8마디 진행). 8분음표 격자 위의 이벤트를 만든다(브라우저 API 없음).
const PROG = [
  { root: 48, chord: [60, 64, 67] }, // C
  { root: 45, chord: [57, 60, 64] }, // Am
  { root: 41, chord: [57, 60, 65] }, // F
  { root: 43, chord: [55, 59, 62] }, // G
  { root: 48, chord: [60, 64, 67] }, // C
  { root: 45, chord: [57, 60, 64] }, // Am
  { root: 38, chord: [57, 62, 65] }, // Dm
  { root: 43, chord: [55, 59, 62] }, // G
];
// 한 마디(8분음표 8칸) 멜로디: 코드음 번호(0~2), +3은 한 옥타브 위 근음.
const LEAD = [0, 2, 1, 3, 2, 1, 3, 4];

export const CHORD_BPM = 100;
export const LEAD_BPM = 115;

// 음악 위상(0 또는 0.5): 공 기록의 친 박·받을 박 중 beat 이하인 마지막 값의 소수부.
// 헤어핀 HIT 박부터 반 박 밀리고, 서브(마디 첫 박)나 다음 헤어핀에서 제자리로 돌아온다.
export function musicPhaseAt(shots, beat) {
  let last = 0;
  for (const s of shots) {
    if (s.hitBeat > beat) break;
    last = s.receiveBeat <= beat ? s.receiveBeat : s.hitBeat;
  }
  return last - Math.floor(last);
}

// phaseAt(beat): 그 박의 음악 위상. 음악 박 m = beat - 위상으로 패턴을 고르고, 이벤트는 경기 박에 둔다.
export function musicEvents(fromBeat, toBeat, bpmAt, phaseAt = () => 0) {
  const out = [];
  for (let i = Math.ceil(fromBeat * 2); i / 2 < toBeat; i++) {
    const beat = i / 2;
    if (beat < fromBeat) continue;
    const m = beat - phaseAt(beat);
    const bar = Math.floor(m / 4);
    const pos = m - bar * 4;
    const { root, chord } = PROG[((bar % 8) + 8) % 8];
    const bpm = bpmAt(beat);
    if (pos === 0 || pos === 2) out.push({ beat, voice: 'kick', durBeats: 0.5, vel: 1 });
    if (pos === 1 || pos === 3) out.push({ beat, voice: 'snare', durBeats: 0.5, vel: 0.9 });
    out.push({ beat, voice: 'hat', durBeats: 0.25, vel: Number.isInteger(m) ? 0.6 : 0.9 });
    out.push({ beat, voice: 'bass', midi: root + (Number.isInteger(m) ? 0 : 12), durBeats: 0.45, vel: 0.8 });
    if (bpm >= CHORD_BPM && (pos === 0 || pos === 2)) out.push({ beat, voice: 'chord', midis: chord, durBeats: 1.5, vel: 0.5 });
    if (bpm >= LEAD_BPM) {
      const step = LEAD[Math.round(pos * 2)];
      const midi = step < 3 ? chord[step] + 12 : chord[0] + 12 * (step - 2);
      out.push({ beat, voice: 'lead', midi, durBeats: 0.4, vel: 0.5 });
    }
  }
  return out;
}
