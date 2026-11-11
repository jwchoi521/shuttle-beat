// 준비 화면: 손잡이, 경기 방식, 타이밍 보정, 경기 시작.
import { el, button, screen } from './ui.js';
import { CONFIG } from '../config.js';

function toggle(options, value, onPick) {
  const wrap = el('div', { class: 'toggle', role: 'group' });
  for (const [v, text] of options) {
    const b = button(text, () => onPick(v));
    b.setAttribute('aria-pressed', String(v === value));
    wrap.append(b);
  }
  return wrap;
}

function calibText(ms) {
  if (!ms) return '보정 없음';
  return `보정 ${ms > 0 ? '+' : ''}${ms}ms`;
}

export function showSetup(root, { settings, onChange, onCalibrate, onPractice, onPlay }) {
  let s = { ...settings };
  const body = el('div', { class: 'col' });
  const section = screen(root, el('h2', {}, '준비'), body);
  const render = () => {
    body.replaceChildren(
      el('div', { class: 'row' },
        el('div', { class: 'field' },
          el('span', { class: 'label' }, '손잡이'),
          toggle([['right', '오른손'], ['left', '왼손']], s.handedness, (v) => { s = { ...s, handedness: v }; onChange(s); render(); }),
          el('span', { class: 'legend' }, el('i', { class: 'dot left' }), '파랑 = 왼쪽 · ', el('i', { class: 'dot right' }), '빨강 = 오른쪽'),
        ),
        el('div', { class: 'field' },
          el('span', { class: 'label' }, '경기'),
          toggle([['singles', '1대1'], ['doubles', '2대2']], s.mode, (v) => { s = { ...s, mode: v }; onChange(s); render(); }),
          el('span', { class: 'legend' }, `${CONFIG.match.targetPoints}점 먼저 내면 승리`),
        ),
      ),
      el('div', { class: 'row' },
        el('div', { class: 'field' }, button('타이밍 보정', onCalibrate), el('span', { class: 'legend' }, calibText(s.calibrationMs))),
        el('div', { class: 'field' }, button('연습하기', onPractice), el('span', { class: 'legend' }, '4가지 동작 튜토리얼')),
        button('경기 시작', () => onPlay(s), 'primary big'),
      ),
    );
  };
  render();
  return () => section.remove();
}
