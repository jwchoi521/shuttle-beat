import { createStage } from './render/stage.js';
import { drawPoseSheet } from './render/poseSheet.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);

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
  app.textContent = '셔틀 비트';
}
