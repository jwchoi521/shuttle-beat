// 경기 한 판: 입력 → 판정 → 경기 엔진 → 소리 예약 → 그리기. 시계는 오디오 시계 하나.
import { CONFIG } from '../config.js';
import { createMatch } from '../core/match.js';
import { TempoMap, syncTempo } from '../core/tempoMap.js';
import { eventToAudioTime, heardBeat } from '../core/clock.js';
import { summarize } from '../core/summary.js';
import { classifyTap, expiredShot } from './tapLogic.js';
import { musicEvents } from '../audio/music.js';
import { sfxEvents } from '../audio/sfxEvents.js';
import { createScheduler } from '../audio/scheduler.js';
import { createRenderer } from '../render/renderer.js';

const JUDGE_TEXT = { perfect: '완벽!', good: '좋아!', early: '빨라요', late: '늦어요', none: '놓쳤어요' };

export function startSession({ canvas, audio, settings, config = CONFIG, autoplay = false, seed = Date.now() >>> 0, onEnd, onPauseChange = () => {} }) {
  const ac = audio.ctx;
  const now = () => ac.currentTime;
  const latency = () => audio.latency();
  const match = createMatch({ mode: settings.mode, seed, config });
  match.start(0);
  const tempoMap = new TempoMap({ beat: 0, time: now() + config.audio.startLeadSec, bpm: config.tempo.startBpm });
  let applied = syncTempo(tempoMap, match.tempoEvents, 0);
  const bpmAt = (b) => tempoMap.bpmAt(b);

  const scheduler = createScheduler({
    tempoMap,
    now,
    lookaheadSec: config.audio.lookaheadSec,
    collect: (a, b) => [...musicEvents(a, b, bpmAt), ...sfxEvents(match, a, b, settings.handedness)],
    play: (e, time) => {
      if (e.voice) return audio.voices[e.voice](time, { midi: e.midi, midis: e.midis, dur: (e.durBeats * 60) / bpmAt(e.beat), vel: e.vel });
      return audio.voices[e.sound](time, { gain: e.gain });
    },
  });

  const renderer = createRenderer(canvas);
  const swingBeats = new Map();
  let lastJudgment = null;
  let paused = false;
  let ended = false;
  let frozenBeat = 0;
  let pausedAt = 0;
  let pausedSchedBeat = 0;
  let countInUntil = null;
  let resuming = false;
  let stopped = false;
  let clickNodes = [];
  let raf = 0;

  // 판정과 같은 기준(출력 지연 + 사용자 보정)으로 지금 들리는 박을 그린다.
  const currentBeat = () => heardBeat(tempoMap, now(), latency(), settings.calibrationMs);

  function sync() {
    applied = syncTempo(tempoMap, match.tempoEvents, applied);
    scheduler.tick();
  }

  function judge(verdict, beat) {
    if (verdict === 'perfect' || verdict === 'good') {
      audio.voices[verdict === 'perfect' ? 'hitPerfect' : 'hit'](now(), { gain: 1 });
      match.resolvePlayer(verdict);
    } else {
      audio.voices.miss(now(), { gain: 1 });
      match.resolvePlayer('miss');
    }
    lastJudgment = { text: JUDGE_TEXT[verdict], beat, kind: verdict };
    sync();
  }

  function tapAt(timeStamp) {
    if (paused || ended) return;
    const tapAudioTime = eventToAudioTime(timeStamp, performance.now(), now());
    const r = classifyTap({ match, tempoMap, tapAudioTime, latency: latency(), calibMs: settings.calibrationMs, config });
    if (!r) return;
    const beat = tempoMap.beatAt(tapAudioTime - settings.calibrationMs / 1000 - latency());
    swingBeats.set(r.shot.id, beat);
    judge(r.verdict, beat);
  }

  const onPointer = (e) => {
    if (e.cancelable) e.preventDefault();
    tapAt(e.timeStamp);
  };
  const onKey = (e) => {
    if (e.repeat || (e.code !== 'Space' && e.code !== 'Enter')) return;
    e.preventDefault();
    tapAt(e.timeStamp);
  };
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') pause();
  };
  const onResize = () => renderer.resize();
  // 전화·알림 등으로 오디오가 밖에서 끊기면(iOS 'interrupted') 시계가 멈추므로 일시정지 화면을 띄운다.
  const onAudioState = () => {
    if (!paused && !ended && !stopped && ac.state !== 'running') pause();
  };

  function frame() {
    raf = requestAnimationFrame(frame);
    if (paused) return;
    sync();
    const lat = latency();
    const pending = match.pendingShot();
    if (autoplay && pending && now() - lat - settings.calibrationMs / 1000 >= tempoMap.timeAt(pending.receiveBeat)) {
      swingBeats.set(pending.id, pending.receiveBeat);
      judge('perfect', pending.receiveBeat);
    }
    const expired = expiredShot({ match, tempoMap, audioNow: now(), latency: lat, calibMs: settings.calibrationMs, config });
    if (expired) judge('none', expired.receiveBeat);
    let beat = currentBeat();
    if (countInUntil !== null) {
      if (beat < countInUntil) beat = countInUntil;
      else countInUntil = null;
    }
    renderer.draw({ match, beat, handedness: settings.handedness, swingBeats, lastJudgment });
    if (match.over && !ended && beat >= match.endBeat + config.flow.resultDelayBeats) {
      ended = true;
      stop();
      onEnd?.(summarize(match));
    }
  }

  function stopClicks(after) {
    clickNodes = clickNodes.filter(({ node, time }) => {
      if (time <= after) return true;
      try { node.stop(); } catch { /* 이미 멈춤 */ }
      return false;
    });
  }

  function pause() {
    if (paused || ended || stopped) return;
    paused = true;
    pausedAt = now();
    stopClicks(pausedAt);
    if (countInUntil === null) {
      frozenBeat = currentBeat();
      pausedSchedBeat = tempoMap.beatAt(pausedAt);
    }
    // 카운트 중에 다시 멈추면 처음 멈춘 박과 예약 위치를 그대로 쓴다.
    audio.suspend();
    onPauseChange(true);
  }

  async function resume() {
    if (!paused || ended || stopped || resuming) return;
    resuming = true;
    try {
      await audio.resume();
    } finally {
      resuming = false;
    }
    if (!paused || stopped) return;
    // 카운트 4박은 음악 박자 위에: 멈춘 박 다음 정수 박(anchor) 바로 앞 4박에 클릭을 둔다.
    const anchor = Math.ceil(frozenBeat - 1e-9);
    const beatSec = 60 / tempoMap.bpmAt(anchor);
    const t0 = now() + 0.1;
    scheduler.cancelAfter(pausedAt);
    tempoMap.shift(t0 + 4 * beatSec - tempoMap.timeAt(anchor));
    scheduler.seek(pausedSchedBeat);
    clickNodes = [];
    for (let k = 0; k < 4; k++) {
      const time = t0 + k * beatSec;
      for (const node of audio.voices.click(time, { accent: k === 0, gain: 1 })) clickNodes.push({ node, time });
    }
    countInUntil = frozenBeat;
    paused = false;
    onPauseChange(false);
  }

  const timer = setInterval(() => { if (!paused) sync(); }, config.audio.tickMs);

  function stop() {
    stopped = true;
    stopClicks(-Infinity);
    ac.removeEventListener?.('statechange', onAudioState);
    cancelAnimationFrame(raf);
    clearInterval(timer);
    canvas.removeEventListener('pointerdown', onPointer);
    window.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', pause);
    window.removeEventListener('resize', onResize);
    scheduler.cancelAfter(-Infinity);
  }

  canvas.addEventListener('pointerdown', onPointer, { passive: false });
  window.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', pause);
  window.addEventListener('resize', onResize);
  ac.addEventListener?.('statechange', onAudioState);
  sync();
  raf = requestAnimationFrame(frame);
  // 시작부터 오디오가 멈춰 있으면(백그라운드에서 돌아온 직후 등) 계속하기로 다시 깨우게 한다.
  if (ac.state && ac.state !== 'running') pause();

  return {
    match,
    tempoMap,
    pause,
    resume,
    stop,
    get paused() {
      return paused;
    },
  };
}
