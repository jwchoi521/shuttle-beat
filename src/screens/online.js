// 친구와 함께: 이름, 방 만들기(1대1), 방 코드로 참가. 초대 링크로 왔으면(invited) 참가하기만 보인다.
import { el, button, screen } from './ui.js';

export function showOnline(root, { name = '', code = '', invited = false, error = '', onCreate, onJoin, onBack }) {
  const nameInput = el('input', { class: 'text-input', maxlength: '8', placeholder: '이름(8자까지)', value: name, 'aria-label': '이름' });
  const codeInput = el('input', { class: 'text-input code', maxlength: '4', placeholder: '방 코드', value: code, 'aria-label': '방 코드', autocapitalize: 'characters' });
  codeInput.addEventListener('input', () => { codeInput.value = codeInput.value.toUpperCase().replace(/[^A-Z]/g, ''); });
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
      invited ? null : el('div', { class: 'card col' },
        el('span', { class: 'label' }, '새 1대1 방 만들기'),
        button('방 만들기', busy(() => onCreate('singles', nameInput.value)), 'primary'),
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
