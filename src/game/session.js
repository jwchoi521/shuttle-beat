// 경기 한 판: 입력 → 판정 → 경기 엔진 → 소리 예약 → 그리기. 시계는 오디오 시계 하나.
// 혼자 하는 경기(기본), 튜토리얼(game.isDone), 온라인 경기(net)를 같은 흐름으로 돌린다.
// 온라인: 내 탭은 바로 소리·스윙으로 반응하고 서버로 보낸다. 경기 진행은 서버가 돌려준 판정 순서대로만 한다.
import { CONFIG } from '../config.js';
import { createMatch } from '../core/match.js';
import { perspective } from '../core/perspective.js';
import { TempoMap, syncTempo } from '../core/tempoMap.js';
import { eventToAudioTime, heardBeat } from '../core/clock.js';
import { summarize } from '../core/summary.js';
import { serverToAudio } from '../net/clockSync.js';
import { classifyTap, expiredShot } from './tapLogic.js';
import { musicEvents, musicPhaseAt } from '../audio/music.js';
import { sfxEvents } from '../audio/sfxEvents.js';
import { createScheduler } from '../audio/scheduler.js';
import { createRenderer } from '../render/renderer.js';

const JUDGE_TEXT = { perfect: '완벽!', good: '좋아!', early: '빨라요', late: '늦어요', none: '놓쳤어요', blocked: '못 막았어요' };

export function startSession({
  canvas, audio, settings, config = CONFIG, autoplay = false, seed = Date.now() >>> 0, onEnd, onPauseChange = () => {},
  game = null, net = null, labels = null, tutorial = null,
}) {
  const ac = audio.ctx;
  const now = () => ac.currentTime;
  const latency = () => audio.latency();
  const calibSec = () => settings.calibrationMs / 1000;
  const match = game?.match ?? (() => { const m = createMatch({ mode: settings.mode, seed, config }); m.start(0); return m; })();
  const cfg = match.config;
  // 온라인: 내가 보낸 판정(공 id → 결과). 서버 확인 전에도 그 판정대로 공이 넘어가는 모습을 그린다.
  const sent = new Map();
  const view = perspective(match, game?.viewer ?? 'me', { localResult: (id) => sent.get(id) });
  // 온라인이면 서버가 정한 시작 시각에 0박이 "들리도록" 맞춘다.
  const anchorTime = () => (net
    ? serverToAudio({ serverMs: net.startAt, offsetMs: net.offsetMs(), perfNowMs: performance.now(), audioNow: now() }) - latency() - calibSec()
    : now() + cfg.audio.startLeadSec);
  const tempoMap = new TempoMap({ beat: 0, time: anchorTime(), bpm: cfg.tempo.startBpm });
  let applied = syncTempo(tempoMap, match.tempoEvents, 0);
  const bpmAt = (b) => tempoMap.bpmAt(b);

  const scheduler = createScheduler({
    tempoMap,
    now,
    lookaheadSec: cfg.audio.lookaheadSec,
    // 음악은 헤어핀 뒤 밀린 랠리를 따라 반 박 밀린다. 화면 보기는 다음 공(계획)을 미리 붙여 두므로, 위상은 1.5박 이상 앞서 정해진다.
    collect: (a, b) => [...musicEvents(a, b, bpmAt, (x) => musicPhaseAt(view.shots, x)), ...sfxEvents(view, a, b, settings.handedness)],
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
  let doneAt = null;
  let ticks = 0;

  // 판정과 같은 기준(출력 지연 + 사용자 보정)으로 지금 들리는 박을 그린다.
  const currentBeat = () => heardBeat(tempoMap, now(), latency(), settings.calibrationMs);

  function sync() {
    applied = syncTempo(tempoMap, match.tempoEvents, applied);
    scheduler.tick();
  }

  function judge(shot, verdict, beat) {
    // 강타는 '완벽'으로만 막을 수 있다.
    if (shot.power && verdict === 'good') verdict = 'blocked';
    const ok = verdict === 'perfect' || verdict === 'good';
    audio.voices[ok ? (verdict === 'perfect' ? 'hitPerfect' : 'hit') : 'miss'](now(), { gain: 1 });
    const result = ok ? verdict : 'miss';
    if (net) {
      sent.set(shot.id, result);
      net.send(shot.id, result);
    } else {
      view.resolvePlayer(result);
    }
    lastJudgment = { text: JUDGE_TEXT[verdict], beat, kind: verdict };
    sync();
  }

  // 온라인: 상대 공이 서버를 거쳐 아직 오지 않았을 때의 탭. 공이 오면 이 시각으로 판정한다(반 박까지만 기억).
  let heldTap = null;
  const HOLD_BEATS = 0.5;
  // 칠 공이 아직 없다: 상대 공이 안 왔거나, 내 앞 판정이 서버에서 아직 안 돌아왔다.
  const noShotYet = () => {
    const p = view.pendingShot();
    return !p || sent.has(p.id);
  };

  function judgeTapAt(tapAudioTime, beat) {
    const r = classifyTap({ match: view, tempoMap, tapAudioTime, latency: latency(), calibMs: settings.calibrationMs, config: cfg });
    if (!r || sent.has(r.shot.id)) return;
    swingBeats.set(r.shot.id, beat);
    judge(r.shot, r.verdict, beat);
  }

  function tapAt(timeStamp) {
    if (paused || ended) return;
    const tapAudioTime = eventToAudioTime(timeStamp, performance.now(), now());
    const beat = tempoMap.beatAt(tapAudioTime - calibSec() - latency());
    if (net && noShotYet()) {
      heldTap = { tapAudioTime, beat };
      return;
    }
    judgeTapAt(tapAudioTime, beat);
  }

  function useHeldTap() {
    if (!heldTap) return;
    if (currentBeat() - heldTap.beat > HOLD_BEATS) {
      heldTap = null;
      return;
    }
    if (noShotYet()) return;
    const { tapAudioTime, beat } = heldTap;
    heldTap = null;
    judgeTapAt(tapAudioTime, beat);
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
  // 온라인은 멈출 수 없으니, 화면을 벗어나고 돌아온 것을 서버에 알린다(그동안 내 공은 서버가 바로 실패 처리).
  const onVisibility = () => {
    if (net) net.away?.(document.visibilityState === 'hidden');
    else if (document.visibilityState === 'hidden') pause();
  };
  const onResize = () => renderer.resize();
  // 전화·알림 등으로 오디오가 밖에서 끊기면(iOS 'interrupted') 시계가 멈추므로 일시정지 화면을 띄운다.
  const onAudioState = () => {
    if (!paused && !ended && !stopped && ac.state !== 'running') pause();
  };

  // 온라인: 서버 판정을 받은 순서대로 경기를 진행한다(내 판정도 서버를 거쳐 돌아온다).
  const unsubscribe = net?.subscribe(({ shotId, slot, result }) => {
    const p = match.pendingShot();
    if (p && p.id === shotId && p.receiver === slot) {
      match.resolvePlayer(result, slot);
      sync();
      useHeldTap();
    }
  });

  // 온라인: 오디오 시계가 멈췄다 돌아오거나 서버 시계 추정이 바뀌면 시각표를 서버에 다시 맞춘다.
  function resync() {
    net.ping?.();
    const drift = anchorTime() - tempoMap.timeAt(0);
    if (Math.abs(drift) < 0.03) return;
    const t = now();
    const oldBeat = tempoMap.beatAt(t);
    tempoMap.shift(drift);
    scheduler.cancelAfter(t);
    scheduler.seek(Math.max(oldBeat, tempoMap.beatAt(t)));
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    if (paused) return;
    sync();
    useHeldTap();
    const lat = latency();
    const pending = view.pendingShot();
    if (autoplay && pending && !sent.has(pending.id) && now() - lat - calibSec() >= tempoMap.timeAt(pending.receiveBeat)) {
      swingBeats.set(pending.id, pending.receiveBeat);
      judge(pending, 'perfect', pending.receiveBeat);
    }
    const expired = expiredShot({ match: view, tempoMap, audioNow: now(), latency: lat, calibMs: settings.calibrationMs, config: cfg });
    if (expired && !sent.has(expired.id)) judge(expired, 'none', expired.receiveBeat);
    let beat = currentBeat();
    if (countInUntil !== null) {
      if (beat < countInUntil) beat = countInUntil;
      else countInUntil = null;
    }
    const tutorialView = tutorial ? { done: tutorial.done, target: tutorial.target } : null;
    renderer.draw({ match: view, beat, handedness: settings.handedness, swingBeats, lastJudgment, labels, tutorial: tutorialView });
    if (ended) return;
    if (game?.isDone) {
      if (doneAt === null && game.isDone()) doneAt = beat + 2;
      if (doneAt !== null && beat >= doneAt) finish({ tutorial: true });
    } else if (view.over && beat >= view.endBeat + cfg.flow.resultDelayBeats) {
      finish(summarize(view));
    }
  }

  function finish(result) {
    ended = true;
    stop();
    onEnd?.(result);
  }

  function stopClicks(after) {
    clickNodes = clickNodes.filter(({ node, time }) => {
      if (time <= after) return true;
      try { node.stop(); } catch { /* 이미 멈춤 */ }
      return false;
    });
  }

  function pause() {
    if (net || paused || ended || stopped) return; // 온라인 경기는 멈추지 않는다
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
    // 카운트 4박은 음악 박자 위에: 멈춘 박 다음 음악 박(anchor, 헤어핀 뒤면 반 박 밀림) 바로 앞 4박에 클릭을 둔다.
    const phase = musicPhaseAt(view.shots, frozenBeat);
    const anchor = Math.ceil(frozenBeat - phase - 1e-9) + phase;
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

  const timer = setInterval(() => {
    if (paused) return;
    if (net && ++ticks % 40 === 0) resync();
    sync();
  }, cfg.audio.tickMs);

  function stop() {
    stopped = true;
    stopClicks(-Infinity);
    unsubscribe?.();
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
    view,
    tempoMap,
    pause,
    resume,
    stop,
    get paused() {
      return paused;
    },
  };
}
