// 대기실: 방 코드·초대 링크, 팀별 참가자와 준비 상태, 방장의 경기 시작.
import { el, button, screen } from './ui.js';
import { perspectiveMap } from '../core/perspective.js';
import { CONFIG } from '../config.js';

const SLOTS = { singles: ['me', 'opp1'], doubles: ['me', 'partner', 'opp1', 'opp2'] };

function statusText(p) {
  if (!p) return '빈자리 · 컴퓨터가 맡아요';
  if (!p.connected) return '연결 끊김';
  return p.ready ? '준비 완료' : '튜토리얼 중';
}

export function showLobby(root, { net, mySlot, inviteUrl, onTutorial, onLeave }) {
  const body = el('div', { class: 'col' });
  const section = screen(root, body);
  const msg = el('p', { class: 'hint small error' });

  async function copyLink() {
    try {
      if (navigator.share) await navigator.share({ title: '배드민턴 리듬 천국', text: '같이 배드민턴 리듬 게임 해요!', url: inviteUrl() });
      else { await navigator.clipboard.writeText(inviteUrl()); msg.textContent = '링크를 복사했어요'; }
    } catch { /* 공유 취소 */ }
  }

  function render(state) {
    if (!state) return;
    const { teams } = perspectiveMap(mySlot);
    const bySlot = Object.fromEntries(state.players.map((p) => [p.slot, p]));
    const slots = SLOTS[state.mode];
    // 자리 이름의 팀(me·partner = us)을 보는 사람 기준 팀으로 바꿔서 나눈다.
    const team = (side) => slots.filter((s) => teams[s === 'me' || s === 'partner' ? 'us' : 'them'] === side);
    const row = (slot) => {
      const p = bySlot[slot];
      return el('li', { class: `player ${p?.ready ? 'ready' : ''}` },
        el('b', {}, p ? `${p.name}${slot === mySlot ? ' (나)' : ''}${state.host === slot ? ' 👑' : ''}` : '—'),
        el('span', {}, statusText(p)));
    };
    const me = bySlot[mySlot];
    const humans = state.players;
    const allReady = humans.length > 0 && humans.every((p) => p.ready);
    const isHost = state.host === mySlot;
    let action;
    if (state.phase === 'playing') action = el('p', { class: 'hint' }, '경기 진행 중… 잠시만요');
    else if (me && !me.ready) action = button('튜토리얼 하기', onTutorial, 'primary');
    else if (isHost) {
      const b = button(allReady ? '경기 시작' : '모두 준비되면 시작할 수 있어요', async () => {
        const r = await net.start();
        msg.textContent = r?.error ?? '';
      }, 'primary big');
      if (!allReady) b.setAttribute('disabled', 'true');
      action = b;
    } else action = el('p', { class: 'hint' }, '방장이 시작하면 경기가 시작돼요');

    body.replaceChildren(
      el('h2', {}, `방 코드 `, el('span', { class: 'room-code' }, state.code)),
      el('div', { class: 'row' },
        button('초대 링크 보내기', copyLink),
        el('span', { class: 'legend' }, `${state.mode === 'doubles' ? '2대2' : '1대1'} · ${CONFIG.match.targetPoints}점 내기`),
      ),
      el('div', { class: 'row teams' },
        el('div', { class: 'card col' }, el('span', { class: 'label us' }, '우리 편'), el('ul', { class: 'players' }, team('us').map(row))),
        el('div', { class: 'card col' }, el('span', { class: 'label them' }, '상대 편'), el('ul', { class: 'players' }, team('them').map(row))),
      ),
      action,
      msg,
      button('나가기', onLeave),
    );
  }

  render(net.state);
  const off = net.on('state', render);
  return () => { off(); section.remove(); };
}
