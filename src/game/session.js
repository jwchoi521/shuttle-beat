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
  let raf = 0;

  const currentBeat = () => heardBeat(tempoMap, now(), latency());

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

  function frame() {
    raf = requestAnimationFrame(frame);
    if (paused) return;
    sync();
    const lat = latency();
    const pending = match.pendingShot();
    if (autoplay && pending && now() - lat >= tempoMap.timeAt(pending.receiveBeat)) {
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

  function pause() {
    if (paused || ended) return;
    paused = true;
    frozenBeat = countInUntil ?? currentBeat();
    pausedAt = now();
    pausedSchedBeat = tempoMap.beatAt(pausedAt);
    audio.suspend();
    onPauseChange(true);
  }

  async function resume() {
    if (!paused || ended) return;
    await audio.resume();
    const beatSec = 60 / tempoMap.bpmAt(frozenBeat);
    const t0 = now() + 0.1;
    scheduler.cancelAfter(pausedAt);
    tempoMap.shift(t0 + 4 * beatSec - tempoMap.timeAt(frozenBeat));
    scheduler.seek(pausedSchedBeat);
    for (let k = 0; k < 4; k++) audio.voices.click(t0 + k * beatSec, { accent: k === 0, gain: 1 });
    countInUntil = frozenBeat;
    paused = false;
    onPauseChange(false);
  }

  const timer = setInterval(() => { if (!paused) sync(); }, config.audio.tickMs);

  function stop() {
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
  sync();
  raf = requestAnimationFrame(frame);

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
