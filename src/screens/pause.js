// 일시정지 화면.
import { el, button } from './ui.js';

export function showPause(root, { onResume, onQuit }) {
  const overlay = el('section', { class: 'overlay' },
    el('div', { class: 'card col' },
      el('h2', {}, '잠깐 쉬는 중'),
      el('p', { class: 'hint small' }, '계속하면 4박을 세고 이어서 해요'),
      button('계속하기', onResume, 'primary big'),
      button('그만하기', onQuit),
    ),
  );
  root.append(overlay);
  return () => overlay.remove();
}
