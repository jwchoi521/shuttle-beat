// 결과 화면.
import { el, button, screen } from './ui.js';

function motionLine(m) {
  if (!m.total) return el('li', {}, el('b', {}, m.name), ' —');
  return el('li', {}, el('b', {}, m.name), ` ${m.success}/${m.total} (${Math.round(m.rate * 100)}%)`);
}

export function showResult(root, { summary, mode, onAgain, onHome, againText = '다시 하기', homeText = '처음으로' }) {
  const section = screen(root,
    el('h2', { class: summary.won ? 'win' : 'lose' }, summary.won ? '이겼어요!' : '아쉽게 졌어요'),
    el('p', { class: 'score' }, `${mode === 'doubles' ? '우리' : '나'} ${summary.us} : ${summary.them} 상대`),
    el('div', { class: 'row' },
      el('div', { class: 'card col' },
        el('p', { class: 'hint' }, `완벽 ${summary.perfect} · 좋아 ${summary.good} · 실패 ${summary.miss}`),
        el('ul', { class: 'motions' }, summary.motions.map(motionLine)),
      ),
      el('div', { class: 'col' },
        el('p', { class: 'comment' }, summary.comment),
        button(againText, onAgain, 'primary big'),
        button(homeText, onHome),
      ),
    ),
  );
  return () => section.remove();
}
