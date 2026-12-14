// 모든 음악과 효과음을 실행 중에 합성한다(오디오 파일 없음). 각 함수는 예약한 소스 노드 배열을 돌려준다.
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

export function createVoices(ctx, { music, sfx }) {
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  function env(dest, time, gain, attack, dur) {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gain, time + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, time + attack + dur);
    g.connect(dest);
    return g;
  }

  function tone(dest, time, { type = 'sine', freq, freqEnd = freq, dur = 0.1, gain = 0.3, attack = 0.004 }) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, time);
    if (freqEnd !== freq) o.frequency.exponentialRampToValueAtTime(freqEnd, time + attack + dur);
    o.connect(env(dest, time, gain, attack, dur));
    o.start(time);
    o.stop(time + attack + dur + 0.05);
    return o;
  }

  function noise(dest, time, { dur = 0.05, gain = 0.3, filter = 'bandpass', freq = 2000, freqEnd = freq, q = 1, attack = 0.002 }) {
    const s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, time);
    if (freqEnd !== freq) f.frequency.exponentialRampToValueAtTime(freqEnd, time + dur);
    s.connect(f);
    f.connect(env(dest, time, gain, attack, dur));
    s.start(time);
    s.stop(time + attack + dur + 0.05);
    return s;
  }

  const notes = (dest, time, freqs, { type = 'triangle', gap = 0.08, dur = 0.12, gain = 0.25 }) =>
    freqs.map((f, i) => tone(dest, time + i * gap, { type, freq: f, dur, gain }));

  const g = (o, base) => base * (o?.gain ?? 1);
  const cueNet = (t, o) => [tone(sfx, t, { type: 'triangle', freq: 1500, dur: 0.025, gain: g(o, 0.45) }), tone(sfx, t + 0.015, { freq: 1100, freqEnd: 900, dur: 0.05, gain: g(o, 0.14) })];

  return {
    // 음악
    kick: (t, o) => [tone(music, t, { freq: 150, freqEnd: 45, dur: 0.22, gain: 0.9 * (o?.vel ?? 1) })],
    snare: (t, o) => [noise(music, t, { dur: 0.14, gain: 0.45 * (o?.vel ?? 1), freq: 1800, q: 0.7 }), tone(music, t, { type: 'triangle', freq: 190, dur: 0.07, gain: 0.25 })],
    hat: (t, o) => [noise(music, t, { dur: 0.035, gain: 0.16 * (o?.vel ?? 1), filter: 'highpass', freq: 7000 })],
    bass: (t, o) => [tone(music, t, { type: 'triangle', freq: mtof(o.midi), dur: Math.max(0.08, o.dur ?? 0.2), gain: 0.32 * (o.vel ?? 1) })],
    chord: (t, o) => o.midis.map((m) => tone(music, t, { type: 'square', freq: mtof(m), dur: Math.max(0.1, o.dur ?? 0.5), gain: 0.035 * (o.vel ?? 1), attack: 0.01 })),
    lead: (t, o) => [tone(music, t, { type: 'square', freq: mtof(o.midi), dur: Math.max(0.06, o.dur ?? 0.15), gain: 0.05 * (o.vel ?? 1) })],

    // 공 종류 신호음(보낸 사람이 치는 순간)
    cue_long: (t, o) => [tone(sfx, t, { freq: 880, dur: 0.07, gain: g(o, 0.45) }), tone(sfx, t + 0.03, { freq: 900, freqEnd: 1800, dur: 0.25, gain: g(o, 0.18) })],
    cue_mid: (t, o) => [tone(sfx, t, { freq: 660, dur: 0.07, gain: g(o, 0.45) }), tone(sfx, t + 0.03, { freq: 700, freqEnd: 1100, dur: 0.14, gain: g(o, 0.18) })],
    cue_short: (t, o) => [tone(sfx, t, { type: 'triangle', freq: 1250, dur: 0.035, gain: g(o, 0.45) }), tone(sfx, t + 0.02, { freq: 520, freqEnd: 640, dur: 0.1, gain: g(o, 0.16) })],
    cue_smashDown: (t, o) => [noise(sfx, t, { dur: 0.12, gain: g(o, 0.9), freq: 2600, q: 0.8 }), tone(sfx, t, { type: 'sawtooth', freq: 1200, freqEnd: 260, dur: 0.22, gain: g(o, 0.14) })],
    cue_pushDown: (t, o) => [noise(sfx, t, { dur: 0.035, gain: g(o, 0.7), filter: 'highpass', freq: 3200 }), tone(sfx, t, { type: 'triangle', freq: 900, dur: 0.03, gain: g(o, 0.3) })],
    // 헤어핀으로 받을 공(네트 앞·네트에 붙음): 아주 짧고 가벼운 높은 "톡".
    cue_drop: (t, o) => cueNet(t, o),
    cue_net: (t, o) => cueNet(t, o),
    // 들어 올릴 공(언더 클리어로 받음): 같은 "톡" 뒤에 짧게 올라가는 미끄럼음.
    cue_netLift: (t, o) => [...cueNet(t, o), tone(sfx, t + 0.05, { freq: 600, freqEnd: 1000, dur: 0.09, gain: g(o, 0.16) })],

    // 타격과 판정
    hit: (t, o) => [noise(sfx, t, { dur: 0.06, gain: g(o, 0.8), freq: 3000, q: 1.2 }), tone(sfx, t, { freq: 1400, freqEnd: 700, dur: 0.06, gain: g(o, 0.3) })],
    hitPerfect: (t, o) => [noise(sfx, t, { dur: 0.07, gain: g(o, 0.9), freq: 3400, q: 1.2 }), tone(sfx, t, { freq: 1600, freqEnd: 800, dur: 0.06, gain: g(o, 0.3) }),
      ...notes(sfx, t + 0.03, [1568, 2093], { type: 'sine', gap: 0.05, dur: 0.14, gain: g(o, 0.16) })],
    miss: (t, o) => [tone(sfx, t, { type: 'sawtooth', freq: 230, freqEnd: 110, dur: 0.38, gain: g(o, 0.18) })],
    drop: (t, o) => [tone(sfx, t, { type: 'triangle', freq: 180, dur: 0.05, gain: g(o, 0.35) })],

    // 내 박 소리
    bounce: (t, o) => [tone(sfx, t, { freq: 210, freqEnd: 120, dur: 0.1, gain: g(o, 0.4) })],
    stepLeft: (t, o) => [tone(sfx, t, { type: 'triangle', freq: 330, dur: 0.05, gain: g(o, 0.35) }), noise(sfx, t, { dur: 0.03, gain: g(o, 0.2), filter: 'lowpass', freq: 900 })],
    stepRight: (t, o) => [tone(sfx, t, { type: 'triangle', freq: 495, dur: 0.05, gain: g(o, 0.35) }), noise(sfx, t, { dur: 0.03, gain: g(o, 0.2), filter: 'lowpass', freq: 1200 })],
    whoosh: (t, o) => [noise(sfx, t, { dur: 0.18, gain: g(o, 0.35), freq: 600, freqEnd: 2600, q: 2 })],
    jump: (t, o) => [tone(sfx, t, { freq: 300, freqEnd: 760, dur: 0.15, gain: g(o, 0.28) }), noise(sfx, t, { dur: 0.15, gain: g(o, 0.2), freq: 800, freqEnd: 2400, q: 2 })],

    // 득점·찬스·경기 끝·메트로놈
    pointUs: (t, o) => notes(sfx, t, [523, 659, 784, 1047], { gain: g(o, 0.25) }),
    pointThem: (t, o) => notes(sfx, t, [392, 330, 262], { gap: 0.1, dur: 0.16, gain: g(o, 0.22) }),
    chance: (t, o) => [tone(sfx, t, { freq: 500, freqEnd: 1500, dur: 0.18, gain: g(o, 0.2) }), ...notes(sfx, t + 0.18, [784, 988, 1175], { type: 'square', gap: 0.05, dur: 0.12, gain: g(o, 0.08) })],
    fanfare: (t, o) => notes(sfx, t, [523, 659, 784, 1047, 784, 1047], { type: 'square', gap: 0.12, dur: 0.2, gain: g(o, 0.09) }),
    click: (t, o) => [tone(sfx, t, { freq: o?.accent ? 1500 : 1000, dur: 0.03, gain: g(o, 0.4) })],
  };
}
