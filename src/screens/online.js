// 친구와 함께: 이름, 방 만들기(1대1/2대2), 방 코드로 참가.
import { el, button, screen } from './ui.js';

export function showOnline(root, { name = '', code = '', error = '', onCreate, onJoin, onBack }) {
  let mode = 'doubles';
  const nameInput = el('input', { class: 'text-input', maxlength: '8', placeholder: '이름(8자까지)', value: name, 'aria-label': '이름' });
  const codeInput = el('input', { class: 'text-input code', maxlength: '4', placeholder: '방 코드', value: code, 'aria-label': '방 코드', autocapitalize: 'characters' });
  codeInput.addEventListener('input', () => { codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z]/g, ''); });
  const modeToggle = el('div', { class: 'toggle', role: 'group' });
  const renderMode = () => {
    modeToggle.replaceChildren(...[['singles', '1대1'], ['doubles', '2대2']].map(([v, text]) => {
      const b = button(text, () => { mode = v; renderMode(); });
      b.setAttribute('aria-pressed', String(v === mode));
      return b;
    }));
  };
  renderMode();
  const msg = el('p', { class: 'hint small error' }, error);
  const busy = (fn) => async () => {
    msg.textContent = '연결하는 중…';
    const err = await fn();
    msg.textContent = err ?? '';
  };
  const s = screen(root,
    el('h2', {}, '친구와 함께'),
    nameInput,
    el('div', { class: 'row' },
      el('div', { class: 'card col' },
        el('span', { class: 'label' }, '새 방 만들기'),
        modeToggle,
        button('방 만들기', busy(() => onCreate(mode, nameInput.value)), 'primary'),
      ),
      el('div', { class: 'card col' },
        el('span', { class: 'label' }, '초대받은 방에 들어가기'),
        codeInput,
        button('참가하기', busy(() => onJoin(codeInput.value, nameInput.value)), 'primary'),
      ),
    ),
    msg,
    button('돌아가기', onBack),
  );
  return () => s.remove();
}
