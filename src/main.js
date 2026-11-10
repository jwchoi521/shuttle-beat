import { createStage } from './render/stage.js';
import { drawPoseSheet } from './render/poseSheet.js';
import { createAudioEngine } from './audio/engine.js';
import { startSession } from './game/session.js';
import { loadSettings } from './core/settings.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);

function safeStorage() {
  try { return window.localStorage; } catch { return undefined; }
}

if (params.has('poses')) {
  const canvas = document.createElement('canvas');
  canvas.className = 'stage';
  app.append(canvas);
  const stage = createStage(canvas);
  const handedness = params.has('left') ? 'left' : 'right';
  const draw = () => { stage.resize(); stage.begin(); drawPoseSheet(stage.ctx, handedness); stage.end(); };
  window.addEventListener('resize', draw);
  document.fonts?.ready.then(draw);
  draw();
} else {
  // 임시 진입(Task 11): 탭하면 저장된 설정으로 바로 경기. Task 12에서 화면 흐름으로 바꾼다.
  app.textContent = '셔틀 비트 — 탭해서 시작';
  app.addEventListener('pointerdown', async () => {
    const audio = createAudioEngine();
    window.__audio = audio;
    await audio.unlock();
    app.textContent = '';
    const canvas = document.createElement('canvas');
    canvas.className = 'stage';
    app.append(canvas);
    const settings = { ...loadSettings(safeStorage()), ...(params.get('mode') ? { mode: params.get('mode') } : {}) };
    window.__session = startSession({
      canvas, audio, settings, autoplay: params.has('autoplay'),
      onEnd: (summary) => { console.log('onEnd', JSON.stringify(summary)); window.__summary = summary; },
    });
  }, { once: true });
}
