// 화면 흐름
//   혼자: 타이틀 → 준비 → (연습) → 경기 → 결과
//   친구와 함께: 타이틀 → 이름·방 만들기/참가 → 튜토리얼(건너뛰기 가능) → 대기실 → 경기 → 결과 → 대기실
// ?poses는 자세 확인 화면, ?autoplay는 자동 경기(개발용), ?room=코드는 초대 링크.
import { createStage } from './render/stage.js';
import { drawPoseSheet } from './render/poseSheet.js';
import { createAudioEngine } from './audio/engine.js';
import { startSession } from './game/session.js';
import { loadSettings, saveSettings } from './core/settings.js';
import { createMatch } from './core/match.js';
import { createTutorial } from './core/tutorial.js';
import { perspectiveMap } from './core/perspective.js';
import { el } from './screens/ui.js';
import { showTitle } from './screens/title.js';
import { showSetup } from './screens/setup.js';
import { showCalibrate } from './screens/calibrate.js';
import { showPause } from './screens/pause.js';
import { showResult } from './screens/result.js';
import { showOnline } from './screens/online.js';
import { showLobby } from './screens/lobby.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const NAME_KEY = 'shuttle-beat:name';

function storage() {
  try { return window.localStorage; } catch { return undefined; }
}
function loadName() {
  try { return storage()?.getItem(NAME_KEY) ?? ''; } catch { return ''; }
}
function saveName(n) {
  try { storage()?.setItem(NAME_KEY, n); } catch { /* 저장소 없음 */ }
}

const state = { settings: loadSettings(storage()), audio: null, net: null, room: null };
let cleanup = null;

function go(show, props) {
  cleanup?.();
  cleanup = show(app, props);
}

async function ensureAudio() {
  if (!state.audio) state.audio = createAudioEngine();
  await state.audio.unlock();
  return state.audio;
}

function setSettings(s) {
  state.settings = s;
  saveSettings(storage(), s);
}

// 경기 화면 틀: 캔버스 + 왼쪽 위 버튼들. sessionOptions는 startSession에 그대로 넘긴다.
const CHIP_NAMES = [['highClear', '하이 클리어'], ['underClear', '언더 클리어'], ['smash', '스매시'], ['push', '푸쉬'], ['hairpin', '헤어핀']];

// 튜토리얼 동작 버튼: 누르면 그 동작을 바로 연습한다. 끝낸 동작은 ✓, 지금 연습 중인 동작은 노랑.
function tutorialChips(tutorial) {
  const wrap = el('div', { class: 'tutorial-chips', role: 'group', 'aria-label': '연습할 동작 고르기' });
  const buttons = CHIP_NAMES.map(([motion, name]) => {
    const b = el('button', { class: 'chip', type: 'button' }, name);
    b.addEventListener('click', () => { tutorial.select(motion); update(); });
    wrap.append(b);
    return [motion, name, b];
  });
  function update() {
    const done = tutorial.done;
    const target = tutorial.target;
    for (const [motion, name, b] of buttons) {
      b.textContent = done.includes(motion) ? `✓ ${name}` : name;
      b.classList.toggle('done', done.includes(motion));
      b.classList.toggle('now', motion === target);
    }
  }
  update();
  const timer = setInterval(update, 200);
  return { node: wrap, stop: () => clearInterval(timer) };
}

function gameScreen({ sessionOptions, allowPause = true, extraButton = null, chipsFor = null }) {
  return (root) => {
    const canvas = el('canvas', { class: 'stage' });
    const muteBtn = el('button', { class: 'icon-btn', type: 'button', 'aria-label': '소리 켜기/끄기' }, state.audio.muted ? '🔇' : '🔊');
    const pauseBtn = allowPause ? el('button', { class: 'icon-btn', type: 'button', 'aria-label': '일시정지' }, '⏸') : null;
    const extra = extraButton ? el('button', { class: 'btn small-btn', type: 'button' }, extraButton.text) : null;
    const chips = chipsFor ? tutorialChips(chipsFor) : null;
    const wrap = el('section', { class: 'game' },
      canvas,
      el('div', { class: 'hud-buttons' }, pauseBtn, muteBtn, extra),
      chips?.node,
      el('div', { class: 'rotate-hint' }, '가로로 돌리면 더 크게 보여요'),
    );
    root.append(wrap);
    let closePause = null;
    const session = startSession({
      canvas,
      audio: state.audio,
      settings: state.settings,
      autoplay: params.has('autoplay'),
      onPauseChange: (paused) => {
        closePause?.();
        closePause = null;
        if (paused) {
          closePause = showPause(wrap, {
            onResume: async () => { await state.audio.unlock(); session.resume(); },
            onQuit: () => go(showTitle, titleProps),
          });
        }
      },
      ...sessionOptions,
    });
    pauseBtn?.addEventListener('click', () => session.pause());
    extra?.addEventListener('click', () => extraButton.onClick(session));
    muteBtn.addEventListener('click', () => {
      state.audio.setMuted(!state.audio.muted);
      muteBtn.textContent = state.audio.muted ? '🔇' : '🔊';
    });
    if (import.meta.env.DEV || params.has('autoplay') || params.has('debug')) { window.__session = session; window.__audio = state.audio; }
    return () => { session.stop(); chips?.stop(); closePause?.(); wrap.remove(); };
  };
}

// ---------- 혼자 하기 ----------
function playSolo() {
  go(gameScreen({
    sessionOptions: {
      onEnd: (summary) => go(showResult, {
        summary,
        mode: state.settings.mode,
        onAgain: async () => { await ensureAudio(); playSolo(); },
        onHome: () => go(showTitle, titleProps),
      }),
    },
  }));
}

// 튜토리얼: 다섯 동작을 한 번씩 성공하면 끝. 건너뛰기 가능.
function playTutorial(onDone, { allowPause = true } = {}) {
  const tutorial = createTutorial({ seed: Date.now() >>> 0 });
  go(gameScreen({
    allowPause,
    sessionOptions: {
      game: { match: tutorial.match, viewer: 'me', isDone: () => tutorial.finished },
      tutorial,
      onEnd: () => onDone(),
    },
    extraButton: { text: '건너뛰기', onClick: () => onDone() },
    chipsFor: tutorial,
  }));
}

const setupProps = () => ({
  settings: state.settings,
  onChange: setSettings,
  onCalibrate: () => go(showCalibrate, {
    audio: state.audio,
    settings: state.settings,
    onSave: (ms) => { setSettings({ ...state.settings, calibrationMs: ms }); go(showSetup, setupProps()); },
    onBack: () => go(showSetup, setupProps()),
  }),
  onPractice: async () => { await ensureAudio(); playTutorial(() => go(showSetup, setupProps())); },
  onPlay: async (s) => { setSettings(s); await ensureAudio(); playSolo(); },
});

// ---------- 친구와 함께 ----------
async function ensureNet() {
  if (!state.net) {
    const { connectNet } = await import('./net/net.js');
    state.net = connectNet();
    state.net.on('start', startOnlineMatch);
  }
  return state.net;
}

const inviteUrl = () => `${location.origin}${location.pathname}?room=${state.room?.code ?? ''}`;

function showOnlineEntry(error = '') {
  // 초대 링크(?room=코드)로 왔으면 참가하기만 보인다. 지금 주소를 읽어서, 방을 나가거나 돌아가면(주소에서 코드가 지워짐) 다시 방 만들기가 보인다.
  const invite = new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';
  go(showOnline, {
    name: loadName(),
    code: invite,
    invited: Boolean(invite),
    error,
    onCreate: async (mode, name) => {
      await ensureAudio();
      saveName(name);
      const net = await ensureNet();
      const r = await net.create(name, mode);
      return enterRoom(r);
    },
    onJoin: async (code, name) => {
      await ensureAudio();
      saveName(name);
      const net = await ensureNet();
      const r = await net.join(code, name);
      return enterRoom(r);
    },
    onBack: () => {
      history.replaceState(null, '', location.pathname);
      go(showTitle, titleProps);
    },
  });
}

function enterRoom(r) {
  if (!r || r.error) return r?.error ?? '서버에 연결하지 못했어요';
  state.room = { code: r.code, slot: r.slot };
  history.replaceState(null, '', `?room=${r.code}`);
  state.net.syncClock(6);
  // 들어오자마자 튜토리얼. 다 하거나 건너뛰면 준비 완료.
  playTutorial(() => { state.net.ready(true); goLobby(); }, { allowPause: false });
  return null;
}

function goLobby() {
  go(showLobby, {
    net: state.net,
    mySlot: state.room.slot,
    inviteUrl,
    onTutorial: () => playTutorial(() => { state.net.ready(true); goLobby(); }, { allowPause: false }),
    onLeave: leaveRoom,
  });
}

function leaveRoom() {
  state.net?.leave();
  state.room = null;
  history.replaceState(null, '', location.pathname);
  go(showTitle, titleProps);
}

async function startOnlineMatch(m) {
  if (!state.room) return;
  const net = state.net;
  await net.syncClock(4);
  const viewer = state.room.slot;
  const match = createMatch({ mode: m.mode, seed: m.seed, humans: m.humans });
  match.start(0);
  const ids = perspectiveMap(viewer).ids;
  const labels = Object.fromEntries(Object.entries(m.names).filter(([slot]) => slot !== viewer).map(([slot, name]) => [ids[slot], name]));
  go(gameScreen({
    allowPause: false,
    sessionOptions: {
      game: { match, viewer },
      labels,
      net: {
        startAt: m.startAt,
        offsetMs: () => net.offsetMs,
        ping: () => net.ping(),
        send: (shotId, result) => net.sendJudgment(shotId, result),
        away: (isAway) => net.away(isAway),
        subscribe: (fn) => net.on('judgment', fn),
      },
      onEnd: (summary) => go(showResult, {
        summary,
        mode: m.mode,
        againText: '방으로 돌아가기',
        homeText: '나가기',
        onAgain: () => goLobby(),
        onHome: leaveRoom,
      }),
    },
  }));
}

const titleProps = {
  onStart: async () => { await ensureAudio(); go(showSetup, setupProps()); },
  onOnline: () => showOnlineEntry(),
};

if (params.has('poses')) {
  const canvas = el('canvas', { class: 'stage' });
  app.append(canvas);
  const stage = createStage(canvas);
  const handedness = params.has('left') ? 'left' : 'right';
  const draw = () => { stage.resize(); stage.begin(); drawPoseSheet(stage.ctx, handedness); stage.end(); };
  window.addEventListener('resize', draw);
  document.fonts?.ready.then(draw);
  draw();
} else if (params.has('room')) {
  showOnlineEntry();
} else {
  go(showTitle, titleProps);
}
