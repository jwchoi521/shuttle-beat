// 화면 흐름: 타이틀 → 준비 → 경기 → 결과. ?poses는 자세 확인 화면, ?autoplay는 자동 경기(개발용).
import { createStage } from './render/stage.js';
import { drawPoseSheet } from './render/poseSheet.js';
import { createAudioEngine } from './audio/engine.js';
import { startSession } from './game/session.js';
import { loadSettings, saveSettings } from './core/settings.js';
import { el } from './screens/ui.js';
import { showTitle } from './screens/title.js';
import { showSetup } from './screens/setup.js';
import { showCalibrate } from './screens/calibrate.js';
import { showPause } from './screens/pause.js';
import { showResult } from './screens/result.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);

function storage() {
  try { return window.localStorage; } catch { return undefined; }
}

const state = { settings: loadSettings(storage()), audio: null };
let cleanup = null;

function go(show, props) {
  cleanup?.();
  cleanup = show(app, props);
}

async function ensureAudio() {
  if (!state.audio) state.audio = createAudioEngine();
  await state.audio.unlock();
  return state.audio;
}

function setSettings(s) {
  state.settings = s;
  saveSettings(storage(), s);
}

function showGame(root) {
  const canvas = el('canvas', { class: 'stage' });
  const muteBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': '소리 켜기/끄기' }, state.audio.muted ? '🔇' : '🔊');
  const pauseBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': '일시정지' }, '⏸');
  const wrap = el('section', { class: 'game' },
    canvas,
    el('div', { class: 'hud-buttons' }, pauseBtn, muteBtn),
    el('div', { class: 'rotate-hint' }, '가로로 돌리면 더 크게 보여요'),
  );
  root.append(wrap);
  let closePause = null;
  const session = startSession({
    canvas,
    audio: state.audio,
    settings: state.settings,
    autoplay: params.has('autoplay'),
    onEnd: (summary) => go(showResult, {
      summary,
      mode: state.settings.mode,
      onAgain: async () => { await ensureAudio(); go(showGame); },
      onHome: () => go(showTitle, titleProps),
    }),
    onPauseChange: (paused) => {
      closePause?.();
      closePause = null;
      if (paused) {
        closePause = showPause(wrap, {
          onResume: async () => { await state.audio.unlock(); session.resume(); },
          onQuit: () => go(showTitle, titleProps),
        });
      }
    },
  });
  pauseBtn.addEventListener('click', () => session.pause());
  muteBtn.addEventListener('click', () => {
    state.audio.setMuted(!state.audio.muted);
    muteBtn.textContent = state.audio.muted ? '🔇' : '🔊';
  });
  window.__session = session;
  window.__audio = state.audio;
  return () => { session.stop(); closePause?.(); wrap.remove(); };
}

const setupProps = () => ({
  settings: state.settings,
  onChange: setSettings,
  onCalibrate: () => go(showCalibrate, {
    audio: state.audio,
    settings: state.settings,
    onSave: (ms) => { setSettings({ ...state.settings, calibrationMs: ms }); go(showSetup, setupProps()); },
    onBack: () => go(showSetup, setupProps()),
  }),
  onPlay: async (s) => { setSettings(s); await ensureAudio(); go(showGame); },
});

const titleProps = {
  onStart: async () => { await ensureAudio(); go(showSetup, setupProps()); },
};

if (params.has('poses')) {
  const canvas = el('canvas', { class: 'stage' });
  app.append(canvas);
  const stage = createStage(canvas);
  const handedness = params.has('left') ? 'left' : 'right';
  const draw = () => { stage.resize(); stage.begin(); drawPoseSheet(stage.ctx, handedness); stage.end(); };
  window.addEventListener('resize', draw);
  document.fonts?.ready.then(draw);
  draw();
} else {
  go(showTitle, titleProps);
}
