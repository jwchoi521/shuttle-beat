// 타이밍 보정: 메트로놈 클릭에 맞춰 탭한 결과로 보정값을 구한다.
import { el, button, screen } from './ui.js';
import { CONFIG } from '../config.js';
import { eventToAudioTime, calibrationFromTaps } from '../core/clock.js';

export function showCalibrate(root, { audio, settings, onSave, onBack }) {
  const c = CONFIG.calibration;
  const info = el('p', { class: 'hint' }, '삑 소리에 맞춰 화면을 탭하세요');
  const dots = el('div', { class: 'beat-dots' });
  const pad = el('button', { class: 'tap-pad', type: 'button', disabled: 'true' }, '탭!');
  const actions = el('div', { class: 'row' });
  const section = screen(root,
    el('h2', {}, '타이밍 보정'),
    info,
    el('p', { class: 'hint small' }, '블루투스 이어폰이면 꼭 해 주세요'),
    dots,
    pad,
    actions,
  );
  let taps = [];
  let timers = [];
  const clear = () => { timers.forEach(clearTimeout); timers = []; };

  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    taps.push(eventToAudioTime(e.timeStamp, performance.now(), audio.ctx.currentTime));
    // 점은 소리가 아니라 탭에 맞춰 켠다(블루투스면 화면이 소리보다 앞서서, 점을 보고 탭하게 되므로).
    dots.children[taps.length - 1]?.classList.add('on');
    pad.classList.remove('hit');
    void pad.offsetWidth;
    pad.classList.add('hit');
  });

  function idle(message, buttons) {
    pad.setAttribute('disabled', 'true');
    if (message) info.textContent = message;
    actions.replaceChildren(...buttons);
  }

  async function run() {
    clear();
    taps = [];
    await audio.unlock();
    const spb = 60 / c.bpm;
    const t0 = audio.ctx.currentTime + 1;
    const clicks = Array.from({ length: c.clicks }, (_, k) => t0 + k * spb);
    clicks.forEach((t, k) => audio.voices.click(t, { accent: k % 4 === 0, gain: 1 }));
    dots.replaceChildren(...clicks.map(() => el('i')));
    info.textContent = '삑 소리에 맞춰 화면을 탭하세요';
    actions.replaceChildren();
    pad.removeAttribute('disabled');
    const endIn = (clicks[clicks.length - 1] + 1 - audio.ctx.currentTime) * 1000;
    timers.push(setTimeout(() => finish(clicks), endIn));
  }

  function finish(clicks) {
    const ms = calibrationFromTaps({ tapTimes: taps, clickTimes: clicks, latency: audio.latency(), config: CONFIG });
    if (ms === null) {
      idle('탭이 부족해요. 다시 해 볼까요?', [button('다시', run, 'primary'), button('돌아가기', onBack)]);
      return;
    }
    idle(`보정 ${ms > 0 ? '+' : ''}${ms}ms`, [
      button('저장', () => onSave(ms), 'primary'),
      button('다시', run),
      button('초기화', () => onSave(0)),
    ]);
  }

  idle(null, [button('시작', run, 'primary'), button('돌아가기', onBack)]);
  dots.replaceChildren(el('span', { class: 'legend' }, `지금: ${settings.calibrationMs ? `${settings.calibrationMs > 0 ? '+' : ''}${settings.calibrationMs}ms` : '보정 없음'}`));
  return () => { clear(); section.remove(); };
}
