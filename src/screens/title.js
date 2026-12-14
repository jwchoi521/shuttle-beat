// 타이틀 화면.
import { el, button, screen } from './ui.js';
import { drawCharacter, PALETTES } from '../render/character.js';
import { READY } from '../render/poses.js';
import { STAGE } from '../render/layout.js';

function hero() {
  const canvas = el('canvas', { class: 'hero', width: 240, height: 300, 'aria-hidden': 'true' });
  const ctx = canvas.getContext('2d');
  const draw = () => {
    ctx.clearRect(0, 0, 240, 300);
    ctx.save();
    ctx.translate(95, 285);
    ctx.scale(0.62, 0.62);
    ctx.translate(0, -STAGE.floorY);
    drawCharacter(ctx, { x: 0, facing: 1, pose: READY, palette: PALETTES.me, isMe: true, expression: 'happy', marker: false });
    ctx.restore();
  };
  draw();
  document.fonts?.ready.then(draw);
  return canvas;
}

export function showTitle(root, { onStart, onOnline }) {
  const s = screen(root,
    el('div', { class: 'title-row' },
      hero(),
      el('div', { class: 'col' },
        el('h1', {}, '배드민턴', el('br'), '리듬 천국'),
        el('p', { class: 'hint' }, '박자에 맞춰 탭하며 배드민턴 동작을 익혀요'),
        el('div', { class: 'row' },
          button('혼자 하기', onStart, 'primary big'),
          button('친구와 함께', onOnline, 'big'),
        ),
        el('p', { class: 'hint small' }, '소리를 켜고(이어폰 권장) 해 주세요'),
      ),
    ),
    el('p', { class: 'credit' }, '배드민턴 초급 공유 콘텐츠 제작 과제 · 만든 이: 2021-11913 최재원'),
  );
  return () => s.remove();
}
