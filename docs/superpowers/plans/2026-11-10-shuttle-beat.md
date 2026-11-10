# 셔틀 비트 구현 계획

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 스마트폰 브라우저에서 박자에 맞춰 탭하며 배드민턴 4동작(하이 클리어·언더 클리어·스매시·푸쉬)의 발·팔 박자를 익히는 리듬 게임을 만든다.

**Architecture:** 모든 것은 하나의 박자 축(beat)으로 움직인다. 순수 로직(템포 맵, 경기 엔진, 판정, 자세, 궤적, 음악·효과음 이벤트)은 브라우저 API 없이 beat만 다루는 모듈로 만들고 `node --test`로 검사한다. 브라우저 쪽(Web Audio 합성·예약, Canvas 그리기, DOM 화면)은 이 순수 모듈을 읽어서 소리를 미리 예약하고 그림을 그린다. 경기 엔진은 플레이어 판정이 들어올 때만 진행한다. 컴퓨터 차례는 그 자리에서 다음 "내가 받을 공"까지 미리 만들어 두므로, 소리를 미리 예약할 수 있다.

**Tech Stack:** Node 24(최소 22.12), Vite 7, 순수 JavaScript ES 모듈, Canvas 2D, Web Audio API, `node:test`. 런타임 의존성 없음.

**Spec:** `docs/superpowers/specs/2026-11-10-rhythm-badminton-design.md`

## Global Constraints

- 프로젝트 루트: `C:\0\26_SNU\2026-2\배드민턴 초급\rhythm_badmin`. 아래 경로는 모두 이 루트 기준이다. `content_badmin`의 코드는 가져오지도, 고치지도 않는다.
- 의존성
  - 런타임 의존성은 0개, devDependency는 `vite`만 쓴다.
  - 오디오·이미지·폰트 파일을 저장소에 넣지 않는다. 글꼴은 Google Fonts의 Jua 링크로 불러오고, 시스템 글꼴을 대체 글꼴로 둔다.
- 다음 파일은 `window`/`document`/`AudioContext`를 참조하지 않는다(Node에서 import할 수 있어야 함): `src/core/*`, `src/game/tapLogic.js`, `src/render/{skeleton,poses,layout,choreo,shuttle,hudView}.js`, `src/audio/{music,sfxEvents,scheduler}.js`.
- 모든 조정값은 `src/config.js`의 `CONFIG`에서 읽는다. 다른 파일에 같은 숫자를 다시 적지 않는다.
- 단위
  - 박자: beat(4분음표). 1마디 = 4 beat. 경기 시작 박이 0이다.
  - 시간: 초(AudioContext 시계). 판정 오차만 ms를 쓴다.
- 화면 문구는 한국어로 쓰고, 리듬천국의 이름·문구·캐릭터·음악은 쓰지 않는다. 확정 문구는 다음과 같다.
  - 판정: `완벽!` `좋아!` `빨라요` `늦어요` `놓쳤어요`
  - 배너: `찬스!`
  - 안내: `가로로 돌리면 더 크게 보여요`, `소리를 켜고(이어폰 권장) 해 주세요`, `블루투스 이어폰이면 꼭 해 주세요`
  - 버튼: `시작하기` `경기 시작` `타이밍 보정` `계속하기` `그만하기` `다시 하기` `처음으로`
  - 게임 이름: `셔틀 비트`
- 발과 손 색은 왼쪽 `#3A7BFF`(파랑), 오른쪽 `#FF4D4D`(빨강)이다. 내 캐릭터의 신발과 라켓 손목밴드, 박자 안내 막대의 발 칸이 같은 색을 쓴다.
- 화면 크기: 논리 화면은 1600×900이고, 내 캐릭터의 키는 315 이상(화면 높이의 35%)이다.
- 커밋 메시지 끝에는 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` 줄을 붙인다.

## Review Focus

1. **동시 탭·빠른 두 번 탭**: 두 손가락으로 동시에 누르거나 빠르게 두 번 탭해도 첫 탭만 판정한다. 두 번째 탭이 다음 공을 미리 판정하면 안 된다. (Task 5)
2. **hit 직전 백그라운드 전환**: 돌아와서 4박 카운트가 끝나면 같은 공을 같은 박자 간격으로 다시 칠 수 있다. 멈춘 사이에 실패로 처리되면 안 된다. (Task 1의 `shift`, Task 5)
3. **이상한 터치 이벤트 `timeStamp`**: 브라우저가 다른 기준(1970년 기준 ms 등)이나 미래 값을 주면 지금 시각으로 대체해서, 판정이 엉뚱하게 틀어지지 않게 한다. (Task 5)
4. **localStorage 없음·값 깨짐**: 사생활 보호 모드처럼 저장소가 없거나 저장된 값이 망가져 있으면 기본값으로 시작하고 오류가 나지 않는다. (Task 6)
5. **타이밍 보정 탭이 엉망**: 탭이 너무 적거나 엉뚱하면 보정값을 바꾸지 않고, 값이 지나치면 ±250ms로 자른다. (Task 5)

---

### Task 1: 프로젝트 뼈대, 설정, 난수, 템포 맵

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `.gitignore`, `src/main.js`, `src/styles.css`, `src/config.js`, `src/core/rng.js`, `src/core/tempoMap.js`
- Test: `tests/rng.test.js`, `tests/tempoMap.test.js`

**Interfaces:**
- Produces:
  - `CONFIG` (`src/config.js`, named export)
  - `createRng(seed: number) => () => number`: [0,1) 균등 분포, mulberry32
  - `class TempoMap`
    - `constructor({ beat = 0, time, bpm })`
    - `timeAt(beat)`, `beatAt(time)`, `bpmAt(beat)`
    - `setTempo(beat, bpm)`: beat가 마지막 구간의 시작보다 작으면 `RangeError`, 같으면 그 구간의 bpm을 교체
    - `shift(seconds)`: 모든 구간의 시각을 그만큼 옮긴다
  - `syncTempo(tempoMap, events: {beat,bpm}[], applied: number) => number`: `events[applied..]`를 `setTempo`로 적용하고 `events.length`를 반환

- [ ] **Step 1: 저장소와 패키지를 만든다**

```bash
cd "C:/0/26_SNU/2026-2/배드민턴 초급/rhythm_badmin" && git init
```

- `package.json`
  - `name: "shuttle-beat"`, `private: true`, `"type": "module"`
  - scripts: `dev: "vite --host"`, `build: "vite build"`, `preview: "vite preview --host"`, `test: "node --test tests/*.test.js"`
  - `devDependencies: { "vite": "^7.3.0" }`, `engines.node: ">=22.12.0"`
- `vite.config.js`: `base: './'`, `build.target: 'es2022'`, `server.host: '0.0.0.0'`
- `.gitignore`: `node_modules/`, `dist/`, `*.log`
- `index.html`
  - `lang="ko"`, `<title>셔틀 비트</title>`
  - viewport: `width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no`
  - Jua Google Fonts 링크
  - `<div id="app"></div>`, `<script type="module" src="/src/main.js">`
- `src/main.js`: 이 단계에서는 "셔틀 비트" 글자만 띄운다.

그다음 `npm install`을 실행한다.

- [ ] **Step 2: `src/config.js`를 작성한다** (설계 문서의 값을 그대로 옮김)

```js
export const CONFIG = {
  judge: { perfectMs: 55, goodMs: 130, nearBeats: 0.5 },
  tempo: { startBpm: 90, perHitBpm: 1, perPointBpm: 4, maxBpm: 150 },
  shots: { warmupHits: 2, mix: { long: 0.65, mid: 0.2, short: 0.15 } },
  rally: { chanceStreak: 6 },
  match: { targetPoints: 3 },
  doubles: { playerReceiveProb: 0.55, maxPartnerStreak: 2 },
  calibration: { clicks: 8, bpm: 100, minValidTaps: 4, validWindowMs: 400, maxOffsetMs: 250 },
  flow: { introBeats: 8, pointBeats: 4, resetBeats: 4, beatsPerBar: 4, resultDelayBeats: 8 },
  audio: { lookaheadSec: 0.12, tickMs: 25, startLeadSec: 0.3 },
};
```

`playerReceiveProb` 0.55에 "파트너는 연속 2번까지" 규칙을 더하면 플레이어 몫이 약 60%가 된다. 설계의 50~70% 범위에 들어간다.

- [ ] **Step 3: 실패하는 테스트를 작성한다** (각 파일 맨 위에 `import { test } from 'node:test'; import assert from 'node:assert/strict';`과 대상 모듈 import)

```js
// tests/rng.test.js
test('같은 시드는 같은 수열', () => { const a = createRng(7), b = createRng(7); for (let i = 0; i < 5; i++) assert.equal(a(), b()); });
test('다른 시드는 다른 수열', () => assert.notEqual(createRng(1)(), createRng(2)()));
test('값은 [0,1)', () => { const r = createRng(3); for (let i = 0; i < 1000; i++) { const v = r(); assert.ok(v >= 0 && v < 1); } });

// tests/tempoMap.test.js
test('기본 변환', () => { const m = new TempoMap({ beat: 0, time: 10, bpm: 120 });
  assert.equal(m.timeAt(0), 10); assert.equal(m.timeAt(4), 12); assert.equal(m.beatAt(12), 4); assert.equal(m.bpmAt(3), 120); assert.equal(m.timeAt(-1), 9.5); });
test('템포 변경은 그 박부터', () => { const m = new TempoMap({ beat: 0, time: 10, bpm: 120 }); m.setTempo(4, 60);
  assert.equal(m.timeAt(2), 11); assert.equal(m.timeAt(5), 13); assert.equal(m.beatAt(13), 5); assert.equal(m.bpmAt(3.99), 120); assert.equal(m.bpmAt(4), 60); });
test('앞 구간에 넣으면 RangeError, 같은 박이면 교체', () => { const m = new TempoMap({ beat: 0, time: 0, bpm: 120 }); m.setTempo(4, 60);
  assert.throws(() => m.setTempo(3, 90), RangeError); m.setTempo(4, 120); assert.equal(m.timeAt(6), 3); });
test('shift는 모든 시각을 옮기고 템포는 그대로', () => { const m = new TempoMap({ beat: 0, time: 0, bpm: 120 }); m.setTempo(4, 60); m.shift(2);
  assert.equal(m.timeAt(0), 2); assert.equal(m.timeAt(5), 5); assert.equal(m.bpmAt(5), 60); assert.equal(m.beatAt(5), 5); });
test('syncTempo는 새 이벤트만 적용', () => { const m = new TempoMap({ beat: 0, time: 0, bpm: 90 }); const ev = [{ beat: 0, bpm: 90 }, { beat: 4, bpm: 60 }];
  assert.equal(syncTempo(m, ev, 0), 2); assert.equal(m.bpmAt(4), 60); ev.push({ beat: 8, bpm: 120 }); assert.equal(syncTempo(m, ev, 2), 3); assert.equal(m.bpmAt(9), 120); });
```

- [ ] **Step 4: 실행해서 실패를 확인한다**: `npm test`가 `Cannot find module` 계열로 FAIL.
- [ ] **Step 5: `src/core/rng.js`와 `src/core/tempoMap.js`를 구현한다**: TempoMap은 `[{beat, time, bpm}]` 구간 배열을 들고, 주어진 박 이하에서 시작하는 마지막 구간으로 계산한다. 첫 구간보다 앞은 첫 구간으로 외삽한다. `beatAt`도 같은 방식으로 시각 기준으로 찾는다.
- [ ] **Step 6: 통과를 확인한다**: `npm test`가 모두 PASS, `npm run build`가 `dist/`를 만든다.
- [ ] **Step 7: 커밋한다** (설계 문서와 이 계획 문서도 함께)

```bash
git add -A && git commit -m "chore: scaffold Shuttle Beat with config, rng and tempo map"
```

### Task 2: 동작 정의

**Files:** Create `src/core/motions.js` · Test `tests/motions.test.js`

**Interfaces:**
- Produces (`src/core/motions.js`):
  - 타입
    - `Motion = 'highClear'|'smash'|'underClear'|'push'`
    - `Flight = 'long'|'mid'|'short'|'smashDown'|'pushDown'`
    - `Handedness = 'right'|'left'`
    - `Foot = 'racket'|'other'`
  - `MOTION_BEATS`, `MOTION_NAMES`(`{ highClear:'하이 클리어', smash:'스매시', underClear:'언더 클리어', push:'푸쉬' }`)
  - `receiveMotionFor(flight) => Motion`, `flightsFrom(motion | 'serve') => Flight[]`
  - `footName(foot, handedness) => '왼발'|'오른발'`, `footSide(foot, handedness) => 'left'|'right'`
  - `footSteps(motion) => {beat, foot}[]`
  - `stepLabels(motion, handedness) => string[]` (길이 = 박 수 + 1)
  - `bannerText(motion, side: 'fore'|'back'|null) => string`

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```js
test('공 → 받는 동작', () => assert.deepEqual(['long', 'mid', 'short', 'smashDown', 'pushDown'].map(receiveMotionFor), ['highClear', 'smash', 'push', 'underClear', 'underClear']));
test('보내는 동작 → 공', () => { assert.deepEqual(flightsFrom('highClear'), ['long', 'mid', 'short']); assert.deepEqual(flightsFrom('underClear'), ['long']);
  assert.deepEqual(flightsFrom('serve'), ['long']); assert.deepEqual(flightsFrom('smash'), ['smashDown']); assert.deepEqual(flightsFrom('push'), ['pushDown']); });
test('박 수', () => assert.deepEqual(MOTION_BEATS, { highClear: 4, smash: 4, underClear: 2, push: 2 }));
test('오른손잡이 안내', () => {
  assert.deepEqual(stepLabels('highClear', 'right'), ['바운스', '왼발', '오른발', '내리기', 'HIT']);
  assert.deepEqual(stepLabels('smash', 'right'), ['바운스', '왼발', '오른발', '점프', 'HIT']);
  assert.deepEqual(stepLabels('underClear', 'right'), ['바운스', '왼발·팔 뻗기', 'HIT']);
  assert.deepEqual(stepLabels('push', 'right'), ['바운스', '왼발·라켓 들기', 'HIT']); });
test('왼손잡이는 발이 바뀐다', () => {
  assert.deepEqual(stepLabels('highClear', 'left'), ['바운스', '오른발', '왼발', '내리기', 'HIT']);
  assert.deepEqual(stepLabels('push', 'left'), ['바운스', '오른발·라켓 들기', 'HIT']);
  assert.equal(footName('racket', 'left'), '왼발'); assert.equal(footSide('other', 'right'), 'left'); });
test('발 딛는 박', () => { for (const m of ['highClear', 'smash', 'underClear', 'push']) assert.deepEqual(footSteps(m), [{ beat: 1, foot: 'other' }, { beat: 2, foot: 'racket' }]); });
test('배너', () => { assert.equal(bannerText('underClear', 'back'), '언더 클리어 (백핸드)!'); assert.equal(bannerText('underClear', 'fore'), '언더 클리어 (포핸드)!'); assert.equal(bannerText('smash', null), '스매시!'); });
```

- [ ] **Step 2: 실패를 확인한다**: `npm test`가 FAIL.
- [ ] **Step 3: `src/core/motions.js`를 구현한다**: 데이터 표와 작은 함수들.
- [ ] **Step 4: 통과를 확인한다**: `npm test`가 PASS.
- [ ] **Step 5: 커밋한다**: `feat: define badminton motions, flights and step labels`

### Task 3: 경기 엔진 (단식)

**Files:** Create `src/core/match.js`, `tests/helpers.js` · Test `tests/match.test.js`

**Interfaces:**
- Consumes: `CONFIG`, `createRng`, `MOTION_BEATS`, `receiveMotionFor`, `flightsFrom`
- Produces (`src/core/match.js`):
  - 타입
    - `PlayerId = 'me'|'partner'|'opp1'|'opp2'`, `Team = 'us'|'them'`, `teamOf(id) => Team`
    - `Shot = { id, rally, hitter, team, motion: Motion|'serve', hitBeat, flight, receiver, receiveMotion, receiveBeat, side: 'fore'|'back'|null, winner: boolean, result: null|'auto'|'perfect'|'good'|'miss'|'whiff' }`
    - `result`는 받는 사람의 결과다. `null`은 판정 대기, `'whiff'`는 컴퓨터가 결정타를 못 받은 것.
  - `createMatch({ mode = 'singles', seed = 1, config = CONFIG } = {}) => Match`
  - `Match`의 메서드
    - `start(beat = 0)`
    - `pendingShot() => Shot|null`
    - `resolvePlayer(result: 'perfect'|'good'|'miss') => boolean`
    - `scoreAt(beat) => {us, them}`
  - `Match`의 읽기 전용 필드
    - `mode`, `players`
    - `shots: Shot[]`: 경기 전체의 공. 미래 박의 공도 들어 있다.
    - `points: {team, beat, reason: 'miss'|'winner'}[]`
    - `tempoEvents: {beat, bpm}[]`, `chanceEvents: {beat}[]`
    - `score: {us, them}`, `streak`, `chance`, `over`, `winner: Team|null`, `endBeat: number|null`
    - `stats: Record<Motion, {perfect, good, miss}>`
- Produces (`tests/helpers.js`):

  ```js
  export function play(match, policy, max = 2000) {
    for (let i = 0; i < max && !match.over; i++) { const s = match.pendingShot(); if (!s) throw new Error('no pending shot'); match.resolvePlayer(policy(s)); }
    if (!match.over) throw new Error('match did not end');
  }
  ```

**엔진 규칙** (rng는 아래에 적힌 순서대로만 호출한다):

- **진행 방식**: `resolvePlayer`가 들어올 때만 진행한다. 컴퓨터가 받는 공은 바로 `result: 'auto'`로 처리하고 다음 공을 만든다. 이렇게 다음 "내가 받을 공"이나 득점이 나올 때까지 미리 생성한다.
- **랠리 시작** `#startRally(serveBeat)`
  - 값 초기화: `rally++`, `rallyHits = 0`, `streak = 0`, `chance = false`, `partnerStreak = 0`
  - 기준 템포: `base = min(maxBpm, startBpm + perPointBpm × points.length)`
  - 템포 이벤트: 첫 랠리는 `start(beat)`의 `beat`에, 그 뒤 랠리는 `serveBeat − beatsPerBar`에 넣는다.
  - 서버: `servingTeam`(처음 값 `'them'`)이 `'us'`면 `'me'`, `'them'`이면 `'opp1'`(복식은 Task 4).
  - 서브 공: `motion: 'serve'`, `flight: 'long'`, `receiveMotion: 'highClear'`, `receiveBeat = serveBeat + 4`.
  - 서브는 `rallyHits`와 템포에 넣지 않는다.
- **공 만들기** `#hit(shot)`: 받은 사람이 성공하면 새 공 N을 만든다. `hitter = shot.receiver`, `motion = shot.receiveMotion`, `hitBeat = shot.receiveBeat`. 순서는 다음과 같다.
  1. `rallyHits++`. 템포 이벤트 `{ beat: hitBeat + 1, bpm: min(maxBpm, base + perHitBpm × rallyHits) }`를 넣는다.
  2. `winner = hitter === 'me' && chance && (motion === 'smash' || motion === 'push')`. 3단계에서 바뀌기 **전의** `chance`로 판단한다.
  3. hitter가 `'me'`면 `streak++`. `streak >= chanceStreak`이고 아직 `chance`가 아니면 `chance = true`로 바꾸고 `chanceEvents.push({ beat: hitBeat + 1 })`.
  4. flight를 정한다.
     - smash → `smashDown`, push → `pushDown`, underClear → `long`
     - highClear:
       - `rallyHits <= warmupHits`면 `long`
       - 아니면 `chance && team === 'them'`일 때 rng로 `mid`/`short`를 반반
       - 그 밖에는 `mix` 비율로 뽑는다
  5. 받는 사람은 상대 팀이다(단식은 한 명). `receiveMotion = receiveMotionFor(flight)`, `receiveBeat = hitBeat + MOTION_BEATS[receiveMotion]`. `side`는 underClear일 때만 rng로 `'fore'`/`'back'`를 반반 정한다.
  6. 받는 사람이 컴퓨터일 때
     - `winner`면 `result = 'whiff'`로 하고 `'us'` 득점(`beat = receiveBeat`, reason `'winner'`)
     - 아니면 `result = 'auto'`로 하고 이어서 `#hit(N)`
- **`resolvePlayer(r)`**
  - 대기 중인 공이 없으면 `false`를 반환한다.
  - 있으면 `result = r`, `stats[receiveMotion][r]++`.
  - `'miss'`면 `'them'` 득점(`beat = receiveBeat`, reason `'miss'`), 아니면 `#hit`. 그다음 `true`를 반환한다.
- **득점** `#score(team, beat)`
  - `points.push`, `score[team]++`, `servingTeam = team`, `streak = 0`, `chance = false`
  - `score[team] >= targetPoints`면 `over = true`, `winner = team`, `endBeat = beat`
  - 아니면 `serveBeat = ceil((beat + pointBeats + resetBeats) / beatsPerBar) × beatsPerBar`로 다음 랠리를 바로 만든다.

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```js
test('계속 실패하면 0:3, 박자가 정확히 맞는다', () => { const m = createMatch({ seed: 1 }); m.start(0); play(m, () => 'miss');
  assert.deepEqual(m.score, { us: 0, them: 3 }); assert.equal(m.winner, 'them'); assert.equal(m.endBeat, 36);
  assert.deepEqual(m.points.map(p => p.beat), [12, 24, 36]);
  assert.deepEqual(m.shots.filter(s => s.motion === 'serve').map(s => [s.hitter, s.hitBeat]), [['opp1', 8], ['opp1', 20], ['opp1', 32]]);
  assert.deepEqual(m.tempoEvents, [{ beat: 0, bpm: 90 }, { beat: 16, bpm: 94 }, { beat: 28, bpm: 98 }]); });
test('계속 성공하면 3:0, 득점은 모두 찬스 결정타', () => { const m = createMatch({ seed: 2 }); m.start(0); play(m, () => 'good');
  assert.deepEqual(m.score, { us: 3, them: 0 }); assert.ok(m.points.every(p => p.reason === 'winner'));
  for (const w of m.shots.filter(s => s.winner)) {
    const before = m.shots.filter(s => s.rally === w.rally && s.hitter === 'me' && s.motion !== 'serve' && s.hitBeat < w.hitBeat);
    assert.ok(before.length >= 6); assert.ok(['smash', 'push'].includes(w.motion)); assert.equal(w.result, 'whiff'); } });
test('찬스 전 스매시·푸쉬는 상대가 받는다', () => { let checked = 0;
  for (let seed = 1; seed <= 8; seed++) { const m = createMatch({ seed }); m.start(0); play(m, () => 'good');
    for (const s of m.shots.filter(s => s.hitter === 'me' && (s.motion === 'smash' || s.motion === 'push'))) {
      const n = m.shots.filter(x => x.rally === s.rally && x.hitter === 'me' && x.motion !== 'serve' && x.hitBeat < s.hitBeat).length;
      if (n < 6) { checked++; assert.equal(s.winner, false); assert.equal(s.result, 'auto'); } } }
  assert.ok(checked > 0); });
test('찬스 뒤 상대 하이 클리어는 나에게 중간 또는 짧게', () => {
  for (let seed = 1; seed <= 5; seed++) { const m = createMatch({ seed }); m.start(0); play(m, () => 'good');
    for (const c of m.chanceEvents) { const next = m.shots.find(s => s.hitBeat >= c.beat && s.team === 'them' && s.motion === 'highClear');
      assert.ok(['mid', 'short'].includes(next.flight)); assert.equal(next.receiver, 'me'); } } });
test('랠리 처음 두 타구는 길게', () => { const m = createMatch({ seed: 4 }); m.start(0); play(m, s => (s.id % 9 === 0 ? 'miss' : 'good'));
  for (let r = 1; r <= m.shots.at(-1).rally; r++) assert.ok(m.shots.filter(s => s.rally === r && s.motion !== 'serve').slice(0, 2).every(s => s.flight === 'long')); });
test('비행 박 수와 팀 교대', () => { const m = createMatch({ seed: 5 }); m.start(0); play(m, s => (s.id % 4 === 0 ? 'miss' : 'perfect'));
  for (const s of m.shots) { assert.equal(s.receiveBeat - s.hitBeat, MOTION_BEATS[s.receiveMotion]); assert.notEqual(teamOf(s.receiver), s.team); } });
test('템포: 타격 1박 뒤 +1, 최대 150', () => { const m = createMatch({ seed: 3 }); m.start(0); play(m, () => 'good');
  assert.deepEqual(m.tempoEvents.slice(0, 2), [{ beat: 0, bpm: 90 }, { beat: 13, bpm: 91 }]);
  const cfg = { ...CONFIG, tempo: { ...CONFIG.tempo, perHitBpm: 10 } }; const f = createMatch({ seed: 3, config: cfg }); f.start(0); play(f, () => 'good');
  assert.ok(f.tempoEvents.every(e => e.bpm <= 150)); assert.ok(f.tempoEvents.some(e => e.bpm === 150)); });
test('같은 시드는 같은 경기', () => { const run = () => { const m = createMatch({ seed: 9 }); m.start(0); play(m, s => (s.id % 6 === 0 ? 'miss' : 'good')); return m.shots; };
  assert.deepEqual(run(), run()); });
test('대기 공이 없으면 resolvePlayer는 false', () => { const m = createMatch({ seed: 1 }); m.start(0); play(m, () => 'miss');
  assert.equal(m.resolvePlayer('good'), false); assert.deepEqual(m.score, { us: 0, them: 3 }); });
test('scoreAt은 박 기준', () => { const m = createMatch({ seed: 1 }); m.start(0); play(m, () => 'miss');
  assert.deepEqual(m.scoreAt(11.9), { us: 0, them: 0 }); assert.deepEqual(m.scoreAt(12), { us: 0, them: 1 }); });
```

- [ ] **Step 2: 실패를 확인한다**: `npm test`가 FAIL.
- [ ] **Step 3: `src/core/match.js`를 구현한다**: 위 규칙대로. 비공개 메서드는 `#startRally`, `#hit`, `#score`.
- [ ] **Step 4: 통과를 확인한다**: `npm test`가 PASS.
- [ ] **Step 5: 커밋한다**: `feat: add rhythm rally engine with chance scoring and tempo events`

### Task 4: 복식 규칙

**Files:** Modify `src/core/match.js` · Test `tests/doubles.test.js`

**Interfaces:**
- Produces:
  - `chooseUsReceiver({ rng, partnerStreak, forced, config }) => 'me'|'partner'`: 순수 함수, named export
  - 복식 match의 `players = ['me', 'partner', 'opp1', 'opp2']`

**규칙:**
- **우리 편이 받을 때**
  - `forced`(찬스 상태이면서 보내는 동작이 highClear)면 `'me'`
  - `partnerStreak >= maxPartnerStreak`면 `'me'`
  - 그 밖에는 `rng() < playerReceiveProb ? 'me' : 'partner'`
  - partner면 `partnerStreak + 1`, 아니면 0으로 되돌린다. 서브를 받을 때도 같은 규칙이다.
- **상대 편이 받을 때**: rng로 `opp1`/`opp2`를 반반 정한다.
- **서버**: 상대 편 서브는 `opp1`과 `opp2`가 번갈아 한다(첫 서브는 `opp1`). 우리 편 서브는 `'me'`가 한다.
- **파트너**: 컴퓨터다. 항상 `'auto'`로 처리하고, `streak`·`stats`에 넣지 않는다. 파트너의 smash·push는 winner가 되지 않는다(Task 3의 2단계 규칙이 이미 보장함).

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```js
test('파트너는 연속 2번까지, 나는 55~68%', () => { const rng = createRng(5); let ps = 0, me = 0;
  for (let i = 0; i < 10000; i++) { const r = chooseUsReceiver({ rng, partnerStreak: ps, forced: false, config: CONFIG });
    if (r === 'partner') { ps++; assert.ok(ps <= 2); } else { ps = 0; me++; } }
  assert.ok(me / 10000 >= 0.55 && me / 10000 <= 0.68); });
test('찬스 강제는 항상 나', () => assert.equal(chooseUsReceiver({ rng: () => 0.99, partnerStreak: 0, forced: true, config: CONFIG }), 'me'));
test('복식: 끝까지 진행되고 우리 편 공의 50~70%를 내가 받는다', () => { let me = 0, all = 0;
  for (let seed = 1; seed <= 20; seed++) { const m = createMatch({ mode: 'doubles', seed }); m.start(0); play(m, s => (s.id % 5 === 0 ? 'miss' : 'good')); assert.ok(m.over);
    const us = m.shots.filter(s => teamOf(s.receiver) === 'us'); all += us.length; me += us.filter(s => s.receiver === 'me').length; }
  assert.ok(me / all >= 0.5 && me / all <= 0.7, String(me / all)); });
test('복식 상대 서브는 번갈아', () => { const m = createMatch({ mode: 'doubles', seed: 1 }); m.start(0); play(m, () => 'miss');
  assert.deepEqual(m.shots.filter(s => s.motion === 'serve').map(s => s.hitter), ['opp1', 'opp2', 'opp1']); });
test('복식 결정타는 내 연속 성공 6번 뒤에만', () => { for (let seed = 1; seed <= 5; seed++) { const m = createMatch({ mode: 'doubles', seed }); m.start(0); play(m, () => 'good');
  assert.ok(m.shots.filter(s => s.hitter === 'partner').every(s => !s.winner));
  for (const w of m.shots.filter(s => s.winner)) assert.ok(m.shots.filter(s => s.rally === w.rally && s.hitter === 'me' && s.motion !== 'serve' && s.hitBeat < w.hitBeat).length >= 6); } });
```

- [ ] **Step 2: 실패를 확인한다**: `npm test`가 FAIL.
- [ ] **Step 3: 구현한다**: `chooseUsReceiver`를 export하고, `#startRally`와 `#hit`의 받는 사람·서버 선택을 mode에 따라 나눈다.
- [ ] **Step 4: 통과를 확인한다**: `npm test`가 모두 PASS(Task 3 테스트 포함).
- [ ] **Step 5: 커밋한다**: `feat: add doubles receiver and server rotation`

### Task 5: 시계, 판정, 탭 처리

**Files:** Create `src/core/clock.js`, `src/core/judge.js`, `src/game/tapLogic.js` · Test `tests/clock.test.js`, `tests/judge.test.js`, `tests/tapLogic.test.js`

**Interfaces:**
- Produces (`src/core/clock.js`):
  - `eventToAudioTime(eventTimeStampMs, perfNowMs, audioNow) => number`
    - `age = perfNow − ts`
    - ts가 유한수가 아니거나 `age < 0` 또는 `age > 1000`이면 `age = 0`
    - 반환값: `audioNow − age / 1000`
  - `tapOffsetMs({ tapAudioTime, calibMs, targetTime, latency }) => ((tapAudioTime − calibMs / 1000) − (targetTime + latency)) × 1000`
  - `heardBeat(tempoMap, audioNow, latency) => tempoMap.beatAt(audioNow − latency)`
  - `calibrationFromTaps({ tapTimes, clickTimes, latency, config }) => number|null`
    1. 각 탭을 가장 가까운 클릭에 짝짓는다.
    2. 오차(ms) = `(tap − (click + latency)) × 1000`. `|오차| ≤ validWindowMs`인 것만 남긴다.
    3. 남은 개수가 `minValidTaps` 미만이면 `null`을 반환한다.
    4. 중앙값을 `±maxOffsetMs`로 자르고 반올림한다. `-0`은 `0`으로 바꾼다.
- Produces (`src/core/judge.js`):
  - `nearWindowMs(bpm, judgeCfg) => nearBeats × 60000 / bpm`
  - `judgeTap(offsetMs, nearMs, judgeCfg) => 'perfect'|'good'|'early'|'late'|null`
    - `|o| ≤ perfectMs`면 `'perfect'`
    - `|o| ≤ goodMs`면 `'good'`
    - `|o| ≤ nearMs`면 부호에 따라 `'early'`/`'late'`
    - 그 밖은 `null`
  - `isExpired(offsetMs, judgeCfg) => offsetMs > goodMs`
- Produces (`src/game/tapLogic.js`):
  - `classifyTap({ match, tempoMap, tapAudioTime, latency, calibMs, config }) => { shot, verdict } | null`
    - 대상 시각: `tempoMap.timeAt(shot.receiveBeat)`
    - 판정 구간: `nearWindowMs(tempoMap.bpmAt(shot.receiveBeat))`
    - 대기 공이 없거나 verdict가 `null`이면 `null`을 반환한다.
  - `expiredShot({ match, tempoMap, audioNow, latency, calibMs, config }) => Shot|null`: audioNow를 탭 시각으로 놓고 계산한 오차가 `isExpired`면 대기 공을 반환한다.

- [ ] **Step 1: 실패하는 테스트를 작성한다** (`near = (a, b) => Math.abs(a - b) < 1e-9`)

```js
// tests/clock.test.js
test('이벤트 시각 변환', () => assert.ok(near(eventToAudioTime(980, 1000, 5), 4.98)));
test('기준이 다르거나 미래인 timeStamp는 지금으로', () => { assert.equal(eventToAudioTime(1.7e12, 1000, 5), 5); assert.equal(eventToAudioTime(1500, 1000, 5), 5); assert.equal(eventToAudioTime(NaN, 1000, 5), 5); });
test('탭 오차', () => assert.equal(Math.round(tapOffsetMs({ tapAudioTime: 2.13, calibMs: 30, targetTime: 2, latency: 0.05 })), 50));
test('보정: 정확하면 0, 일정하게 늦으면 그 값', () => { const c = [1, 1.6, 2.2, 2.8, 3.4, 4.0, 4.6, 5.2];
  assert.equal(calibrationFromTaps({ tapTimes: c.map(t => t + 0.02), clickTimes: c, latency: 0.02, config: CONFIG }), 0);
  assert.equal(calibrationFromTaps({ tapTimes: c.map(t => t + 0.1), clickTimes: c, latency: 0, config: CONFIG }), 100); });
test('보정: 튀는 값에 강하고, 적으면 null, 크면 250', () => { const c = [1, 1.6, 2.2, 2.8, 3.4];
  assert.equal(calibrationFromTaps({ tapTimes: [1.05, 1.65, 2.25, 2.85, 3.75], clickTimes: c, latency: 0, config: CONFIG }), 50);
  assert.equal(calibrationFromTaps({ tapTimes: [1.05, 1.65, 2.25], clickTimes: c, latency: 0, config: CONFIG }), null);
  assert.equal(calibrationFromTaps({ tapTimes: c.map(t => t + 0.28), clickTimes: c, latency: 0, config: CONFIG }), 250); });

// tests/judge.test.js
const J = CONFIG.judge;
test('경계값', () => { assert.equal(judgeTap(55, 333, J), 'perfect'); assert.equal(judgeTap(-55, 333, J), 'perfect'); assert.equal(judgeTap(55.1, 333, J), 'good');
  assert.equal(judgeTap(-130, 333, J), 'good'); assert.equal(judgeTap(-130.1, 333, J), 'early'); assert.equal(judgeTap(131, 333, J), 'late');
  assert.equal(judgeTap(-334, 333, J), null); assert.equal(judgeTap(334, 333, J), null); });
test('판정 구간은 0.5박', () => { assert.equal(Math.round(nearWindowMs(90, J)), 333); assert.equal(nearWindowMs(150, J), 200); });
test('만료', () => { assert.equal(isExpired(130, J), false); assert.equal(isExpired(130.1, J), true); });

// tests/tapLogic.test.js — 첫 대기 공은 상대 서브(8박)를 받는 내 하이 클리어, hit 박 12
const L = 0.05;
function setup() { const match = createMatch({ seed: 1 }); match.start(0); const tempoMap = new TempoMap({ beat: 0, time: 0, bpm: 90 });
  const applied = syncTempo(tempoMap, match.tempoEvents, 0); return { match, tempoMap, applied }; }
const args = (o) => ({ latency: L, calibMs: 0, config: CONFIG, ...o });
test('정확한 탭은 완벽', () => { const { match, tempoMap } = setup(); const r = classifyTap(args({ match, tempoMap, tapAudioTime: tempoMap.timeAt(12) + L }));
  assert.equal(r.verdict, 'perfect'); assert.equal(r.shot.receiveBeat, 12); });
test('hit 박에서 먼 탭은 무시', () => { const { match, tempoMap } = setup(); assert.equal(classifyTap(args({ match, tempoMap, tapAudioTime: tempoMap.timeAt(11) + L })), null); });
test('빠른 두 번째 탭은 다음 공에 쓰이지 않는다', () => { const { match, tempoMap, applied } = setup(); const t = tempoMap.timeAt(12) + L;
  match.resolvePlayer(classifyTap(args({ match, tempoMap, tapAudioTime: t })).verdict); syncTempo(tempoMap, match.tempoEvents, applied);
  assert.equal(classifyTap(args({ match, tempoMap, tapAudioTime: t + 0.05 })), null); });
test('멈췄다 이어도 같은 공을 같은 간격으로 칠 수 있다', () => { const { match, tempoMap } = setup(); const oldT = tempoMap.timeAt(12); tempoMap.shift(10);
  assert.equal(expiredShot(args({ match, tempoMap, audioNow: oldT + L + 0.2 })), null);
  assert.equal(classifyTap(args({ match, tempoMap, tapAudioTime: oldT + 10 + L })).verdict, 'perfect'); });
test('hit 박이 지나면 만료', () => { const { match, tempoMap } = setup(); const T = tempoMap.timeAt(12) + L;
  assert.equal(expiredShot(args({ match, tempoMap, audioNow: T + 0.129 })), null); assert.equal(expiredShot(args({ match, tempoMap, audioNow: T + 0.131 })).receiveBeat, 12); });
```

- [ ] **Step 2: 실패를 확인한다**: `npm test`가 FAIL.
- [ ] **Step 3: 세 파일을 구현한다.**
- [ ] **Step 4: 통과를 확인한다**: `npm test`가 PASS.
- [ ] **Step 5: 커밋한다**: `feat: add audio-clock tap judging and calibration math`

### Task 6: 설정 저장과 결과 요약

**Files:** Create `src/core/settings.js`, `src/core/summary.js` · Test `tests/settings.test.js`, `tests/summary.test.js`

**Interfaces:**
- Produces (`src/core/settings.js`):
  - `DEFAULT_SETTINGS = { handedness: 'right', mode: 'singles', calibrationMs: 0 }`, 저장 키 `SETTINGS_KEY = 'shuttle-beat:settings'`
  - `loadSettings(storage) => Settings`
    - storage가 없거나, `getItem`이 throw하거나, JSON이 깨졌으면 기본값을 쓴다.
    - 값이 이상한 항목은 그 항목만 기본값으로 바꾼다.
    - `calibrationMs`는 `±calibration.maxOffsetMs`로 자른 정수다.
  - `saveSettings(storage, settings) => boolean`: throw하면 `false`
- Produces (`src/core/summary.js`):
  - `summarize(match) => { us, them, won, perfect, good, miss, motions: {motion, name, total, success, rate}[], comment }`
    - `motions` 순서: highClear, underClear, smash, push
    - `rate = total ? success / total : null`
    - `comment`는 전체 성공률 `(perfect + good) / total`로 정한다.

      | 성공률 | comment |
      |---|---|
      | 0.9 이상 | `'발과 라켓이 박자에 딱 붙었어요!'` |
      | 0.7 이상 | `'몸이 박자를 기억하기 시작했어요.'` |
      | 0.5 이상 | `'좋은 출발이에요. 한 판 더?'` |
      | 그 밖, 또는 기록 0개 | `'천천히 소리를 들으며 다시 해 봐요.'` |

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```js
// tests/settings.test.js
test('저장소가 없거나 깨져도 기본값', () => { assert.deepEqual(loadSettings(undefined), DEFAULT_SETTINGS);
  assert.deepEqual(loadSettings({ getItem() { throw new Error('denied'); } }), DEFAULT_SETTINGS);
  assert.deepEqual(loadSettings({ getItem: () => '{oops' }), DEFAULT_SETTINGS);
  assert.deepEqual(loadSettings({ getItem: () => JSON.stringify({ handedness: 'up', mode: 'triples', calibrationMs: 'x' }) }), DEFAULT_SETTINGS); });
test('보정값은 ±250으로', () => assert.equal(loadSettings({ getItem: () => JSON.stringify({ calibrationMs: 900 }) }).calibrationMs, 250));
test('저장과 불러오기', () => { const mem = new Map(); const st = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const s = { handedness: 'left', mode: 'doubles', calibrationMs: -40 }; assert.equal(saveSettings(st, s), true); assert.deepEqual(loadSettings(st), s);
  assert.equal(saveSettings({ setItem() { throw new Error('full'); } }, s), false); });

// tests/summary.test.js
test('모두 성공', () => { const m = createMatch({ seed: 2 }); m.start(0); play(m, () => 'good'); const r = summarize(m);
  assert.equal(r.won, true); assert.equal(r.miss, 0); assert.deepEqual(r.motions.map(x => x.motion), ['highClear', 'underClear', 'smash', 'push']);
  assert.equal(r.comment, '발과 라켓이 박자에 딱 붙었어요!'); });
test('모두 실패', () => { const m = createMatch({ seed: 1 }); m.start(0); play(m, () => 'miss'); const r = summarize(m);
  assert.equal(r.won, false); assert.equal(r.motions[0].rate, 0); assert.equal(r.motions[2].rate, null); assert.equal(r.comment, '천천히 소리를 들으며 다시 해 봐요.'); });
```

- [ ] **Step 2: 실패를 확인한다**: `npm test`가 FAIL.
- [ ] **Step 3: 두 파일을 구현한다.**
- [ ] **Step 4: 통과를 확인한다**: `npm test`가 PASS.
- [ ] **Step 5: 커밋한다**: `feat: add safe settings storage and result summary`

### Task 7: 자세와 뼈대

**Files:** Create `src/render/skeleton.js`, `src/render/poses.js` · Test `tests/poses.test.js`

**Interfaces:**
- Produces (`src/render/skeleton.js`):
  - `DIMS = { torso: 110, neck: 18, headR: 42, upperArm: 62, foreArm: 58, thigh: 74, shin: 72, racketShaft: 70, racketHeadR: 32 }`: 라켓은 실제 비율의 약 1.3배.
  - `Pose = { hipX, hipY, torso, rUpper, rFore, racket, oUpper, oFore, rThigh, rShin, oThigh, oShin }`
    - 좌표는 캐릭터 기준이다: 앞 = +x, 위 = +y, 바닥 y = 0.
    - 각도는 절대각(도)이다: 0 = 앞, 90 = 위, −90 = 아래.
    - `r*`는 라켓 쪽 팔·다리, `o*`는 반대쪽. `hipY`는 엉덩이 높이(점프하면 커짐).
  - `solveSkeleton(pose, dims = DIMS) => { hip, neck, head, shoulder, rElbow, rHand, racketHead, racketTip, oElbow, oHand, rKnee, rAnkle, oKnee, oAnkle }`
    - 각 값은 `{x, y}`.
    - `head`는 머리 중심, `racketHead`는 라켓 면 중심, `racketTip`은 라켓 끝이다. 어깨는 하나(옆모습).
- Produces (`src/render/poses.js`):
  - `READY: Pose`
  - `keyframesFor(motion, side) => {beat, pose}[]`: 0..박수−1 박의 자동 구간. 마지막 키프레임이 hit 직전 대기 자세다.
  - `contactPose(motion, side)`, `followPose(motion, side)`: underClear는 side마다 다른 자세, 나머지는 side를 무시한다.
  - `poseAt(motion | 'serve' | 'idle', motionBeat, { side = null, swingBeat = null } = {}) => Pose`
    - `'idle'`이거나 `motionBeat < 0`이면 `READY`.
    - `swingBeat`가 `null`이거나 `motionBeat < swingBeat`일 때: 키프레임 사이를 smoothstep으로 보간하고, 마지막 키프레임 이후에는 그 자세를 유지한다.
    - 그 외에는 `t = motionBeat − swingBeat`로 정한다.
      - `t = 0`: `contactPose`(곧바로 전환)
      - `0 < t < 0.5`: contact → follow 보간
      - `0.5 ≤ t < 1`: follow → READY 보간
      - 그 뒤: `READY`
    - `'serve'`: −1박 준비, 0박 contact, 0.5박 follow, 1박 READY. `swingBeat`는 무시한다.
  - `contactPoint(motion | 'serve', side) => {x, y}` = `solveSkeleton(contactPose).racketHead`

아래 테스트는 설계 3절의 자세를 숫자로 옮긴 것이다. 각도 값은 구현자가 정하고, 테스트가 통과하도록 다듬는다.

- [ ] **Step 1: 실패하는 테스트를 작성한다** (`S = (m, b, side = null) => solveSkeleton(poseAt(m, b, { side }))`, `C = (m, side = null) => solveSkeleton(contactPose(m, side))`, `foot = s => Math.min(s.rAnkle.y, s.oAnkle.y)`, `M4 = ['highClear', 'smash']`, `M2 = ['underClear', 'push']`)

```js
test('서 있는 자세는 발이 바닥에', () => {
  const ground = [solveSkeleton(READY), ...['highClear', 'underClear', 'push'].flatMap(m => [0, 1, ...(M4.includes(m) ? [2, 3] : [])].map(b => S(m, b, 'fore'))),
    S('smash', 0), S('smash', 1), S('smash', 2), C('highClear'), C('underClear', 'fore'), C('underClear', 'back'), C('push')];
  for (const s of ground) assert.ok(Math.abs(foot(s)) <= 6); });
test('키는 315 이상', () => { const s = solveSkeleton(READY); assert.ok(s.head.y + DIMS.headR >= 315); });
test('바운스: 다리 벌리고 무릎 굽힘', () => { for (const m of [...M4, ...M2]) { const s = S(m, 0, 'fore');
  assert.ok(Math.abs(s.rAnkle.x - s.oAnkle.x) >= 60); assert.ok(s.hip.y < DIMS.thigh + DIMS.shin - 10); } });
test('1박은 반대발, 2박은 라켓발', () => { for (const m of [...M4, ...M2]) assert.ok(Math.abs(S(m, 1, 'fore').oAnkle.x - S(m, 0, 'fore').oAnkle.x) >= 30);
  for (const m of M4) assert.ok(Math.abs(S(m, 2).rAnkle.x - S(m, 1).rAnkle.x) >= 30);
  for (const m of M2) assert.ok(Math.abs(C(m, 'fore').rAnkle.x - S(m, 1, 'fore').rAnkle.x) >= 30); });
test('하이 클리어 2박: 라켓이 머리 위 대각선 앞', () => { const s = S('highClear', 2); assert.ok(s.racketTip.y > s.head.y && s.racketTip.x > s.shoulder.x); });
test('하이 클리어·스매시 3박: 팔꿈치가 앞·위, 라켓 헤드가 엉덩이 근처', () => { for (const m of M4) { const s = S(m, 3);
  assert.ok(s.rElbow.y >= s.shoulder.y && s.rElbow.x > s.shoulder.x); assert.ok(s.racketTip.y < s.rHand.y); assert.ok(Math.abs(s.racketTip.y - s.hip.y) <= 50); } });
test('하이 클리어 타점은 머리 위', () => { const c = C('highClear'); assert.ok(c.racketHead.y > c.head.y + 80); assert.ok(Math.abs(c.racketHead.x - c.head.x) <= 40); });
test('스매시: 3박과 타점에서 공중, 타점은 조금 앞', () => { assert.ok(foot(S('smash', 3)) >= 20); assert.ok(foot(C('smash')) >= 20);
  assert.ok(C('smash').racketHead.x >= C('highClear').racketHead.x + 30); });
test('언더 클리어 1박: 팔 앞으로, 헤드 아래', () => { for (const side of ['fore', 'back']) { const s = S('underClear', 1, side);
  assert.ok(s.rHand.x > s.shoulder.x + 80); assert.ok(s.racketTip.y < s.rHand.y); } });
test('언더 클리어 포핸드와 백핸드는 모양이 다르다', () => assert.ok(Math.abs(poseAt('underClear', 1, { side: 'fore' }).rUpper - poseAt('underClear', 1, { side: 'back' }).rUpper) >= 20));
test('언더 클리어 타점: 위로 던지듯, 라켓발 런지', () => { for (const side of ['fore', 'back']) { const c = C('underClear', side);
  assert.ok(c.racketTip.y > c.rHand.y); assert.ok(c.rAnkle.x - c.oAnkle.x >= 60); } });
test('푸쉬 1박: 팔은 위 대각선, 헤드는 대각선 위', () => { const s = S('push', 1); assert.ok(s.rHand.y > s.shoulder.y); assert.ok(s.racketTip.y > s.rHand.y && s.racketTip.x > s.rHand.x); });
test('푸쉬 타점: 라켓을 내리며 앞으로', () => { const c = C('push'), s = S('push', 1);
  assert.ok(c.racketTip.y <= s.racketTip.y - 20); assert.ok(c.racketTip.x > c.rHand.x + 60); assert.ok(c.rAnkle.x - c.oAnkle.x >= 60); });
test('스윙 전에는 대기 자세 유지, 스윙하면 바로 타점 자세', () => {
  assert.deepEqual(poseAt('highClear', 3.9), poseAt('highClear', 3)); assert.deepEqual(poseAt('highClear', 4.2), poseAt('highClear', 3));
  assert.deepEqual(poseAt('highClear', 3.95, { swingBeat: 3.95 }), contactPose('highClear')); });
test('보간 값은 양 끝 사이', () => { const a = poseAt('highClear', 1).rUpper, b = poseAt('highClear', 2).rUpper, m = poseAt('highClear', 1.5).rUpper;
  assert.ok(m >= Math.min(a, b) && m <= Math.max(a, b)); });
```

- [ ] **Step 2: 실패를 확인한다**: `npm test`가 FAIL.
- [ ] **Step 3: `skeleton.js`(정기구학)와 `poses.js`(키프레임 표와 보간)를 구현한다.**
- [ ] **Step 4: 통과를 확인한다**: `npm test`가 PASS.
- [ ] **Step 5: 커밋한다**: `feat: add cartoon skeleton and per-beat motion keyframes`

### Task 8: 배치, 움직임, 셔틀 궤적

**Files:** Create `src/render/layout.js`, `src/render/choreo.js`, `src/render/shuttle.js` · Test `tests/choreo.test.js`, `tests/shuttle.test.js`

**Interfaces:**
- Consumes: `teamOf`, `MOTION_BEATS`, `contactPoint`
- Produces (`src/render/layout.js`)
  - `STAGE = { w: 1600, h: 900, floorY: 760, netX: 800, netTopY: 520, courtL: 100, courtR: 1500 }`: 화면 좌표, y는 아래로
  - `SPOT_X = { us: { rear: 260, mid: 470, front: 640 }, them: { rear: 1340, mid: 1130, front: 960 } }`
  - `spotForMotion(m)`: highClear·smash → `'rear'`, underClear → `'mid'`, push → `'front'`, serve·idle → `'mid'`
  - `complementSpot(spot)`: rear → front, front → rear, mid → rear
  - `facingOf(team)`: us `1`, them `−1`
  - `toScreen(local, x, facing) => { x: x + local.x × facing, y: STAGE.floorY − local.y }`
- Produces (`src/render/choreo.js`)
  - `actorState(playerId, beat, match, { swingBeats = new Map() } = {}) => { x, facing, motion, motionBeat, side, swingBeat }`
    - **진행 중인 행동**: 이 선수가 receiver이고 `S.hitBeat ≤ beat < S.receiveBeat + 1`인 마지막 공 S가 있으면
      - `motion = S.receiveMotion`, `motionBeat = beat − S.hitBeat`, `side = S.side`
      - `swingBeat`: 컴퓨터는 `MOTION_BEATS[motion]`. 나는 `swingBeats.get(S.id) − S.hitBeat`, 아직 탭하지 않았으면 `null`.
    - S가 없고, 이 선수가 서브하는 공에서 `hitBeat − 2 ≤ beat < hitBeat + 1`이면 `'serve'`(`motionBeat = beat − hitBeat`).
    - 둘 다 아니면 `'idle'`.
    - **위치 x**
      - 랠리 시작 자리: 단식은 모두 mid. 복식은 서버와 서브 받는 사람이 mid, 각자의 짝이 rear.
      - 다음 랠리 서브 `hitBeat − 4 ~ −2` 구간에 그 시작 자리로 옮겨 간다.
      - 공 S마다 `[S.hitBeat, S.hitBeat + 2]` 구간에, receiver는 `spotForMotion(S.receiveMotion)` 자리로, 복식의 같은 팀 다른 선수는 `complementSpot` 자리로 smoothstep으로 옮겨 간다.
      - 그 밖의 구간은 마지막 자리를 유지한다.
  - `contactAt(match, playerId, beat) => {x, y}`: 그 박에 이 선수가 치는 공(receiveBeat가 그 박인 받기, 또는 그 박의 서브)의 `contactPoint`를 `toScreen`한 값
- Produces (`src/render/shuttle.js`)
  - `ARC`: 시작값 `{ long: 430, mid: 330, short: 250, smashDown: 60, pushDown: 80 }`. 네트 테스트가 통과하도록 조정한다.
  - `shuttleState(match, beat, { contactAt }) => { visible, x, y, angle, falling }`
    - `contactAt(playerId, beat)`는 화면 좌표 `{x, y}`를 돌려준다.
    - **날고 있는 공**: 같은 랠리에서 `hitBeat ≤ beat`인 마지막 공 S를 쓴다.
      - `u = (beat − hitBeat) / (receiveBeat − hitBeat)`
      - p0 = 보낸 사람의 hitBeat 타점, p1 = 받는 사람의 receiveBeat 타점
      - `x = lerp(p0.x, p1.x, e)`, `y = lerp(p0.y, p1.y, e) − ARC[flight] × 4u(1 − u)`
      - `e`는 smashDown·pushDown이면 `1 − (1 − u)²`, 그 밖은 `u`
    - **판정 대기**(`result` null, `beat > receiveBeat`): 같은 식으로 u > 1까지 이어 간다(최대 0.5박).
    - **miss·whiff**: receiveBeat 뒤 0.5박 동안 이어서 날다가 `floorY`까지 떨어진다. 그 뒤 바닥에 놓여 있다가, 다음 서브 4박 전부터 사라진다. receiveBeat부터 사라질 때까지 `falling = true`.
    - 서브 hitBeat 전에는 `visible = false`.

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```js
const games = () => [1, 2, 3].flatMap(seed => ['singles', 'doubles'].map(mode => { const m = createMatch({ mode, seed }); m.start(0); play(m, s => (s.id % 7 === 0 ? 'miss' : 'good')); return m; }));
test('받는 사람은 hit 박에 자기 자리에 있다', () => { for (const m of games()) for (const s of m.shots)
  assert.equal(actorState(s.receiver, s.receiveBeat, m).x, SPOT_X[teamOf(s.receiver)][spotForMotion(s.receiveMotion)]); });
test('복식 같은 팀은 겹치지 않는다', () => { for (const m of games().filter(g => g.mode === 'doubles')) for (const s of m.shots) {
  const mate = { me: 'partner', partner: 'me', opp1: 'opp2', opp2: 'opp1' }[s.receiver];
  assert.ok(Math.abs(actorState(s.receiver, s.receiveBeat, m).x - actorState(mate, s.receiveBeat, m).x) >= 150); } });
test('컴퓨터는 hit 박에, 나는 탭 박에 스윙', () => { const m = games()[0]; const opp = m.shots.find(s => s.receiver === 'opp1'); const mine = m.shots.find(s => s.receiver === 'me');
  assert.equal(actorState('opp1', opp.receiveBeat, m).swingBeat, MOTION_BEATS[opp.receiveMotion]);
  const st = actorState('me', mine.receiveBeat, m, { swingBeats: new Map([[mine.id, mine.receiveBeat - 0.05]]) });
  assert.ok(Math.abs(st.swingBeat - (MOTION_BEATS[mine.receiveMotion] - 0.05)) < 1e-9); });
test('셔틀은 보낸 사람 타점에서 출발해 받는 사람 타점에 도착', () => { const m = games()[1]; const ca = (id, b) => contactAt(m, id, b);
  for (const s of m.shots.slice(0, 20)) { const a = shuttleState(m, s.hitBeat, { contactAt: ca }), b = shuttleState(m, s.receiveBeat - 1e-6, { contactAt: ca });
    assert.ok(Math.abs(a.x - ca(s.hitter, s.hitBeat).x) < 1e-6); assert.ok(Math.abs(b.x - ca(s.receiver, s.receiveBeat).x) < 1); } });
test('모든 궤적은 네트를 넘는다', () => { for (const m of games()) { const ca = (id, b) => contactAt(m, id, b);
  for (const s of m.shots) { let prev = shuttleState(m, s.hitBeat, { contactAt: ca });
    for (let b = s.hitBeat + 0.01; b < s.receiveBeat; b += 0.01) { const cur = shuttleState(m, b, { contactAt: ca });
      if ((prev.x - STAGE.netX) * (cur.x - STAGE.netX) <= 0) assert.ok(cur.y < STAGE.netTopY - 10, `${s.flight} y=${cur.y}`); prev = cur; } } } });
test('실패하면 바닥으로', () => { const m = createMatch({ seed: 1 }); m.start(0); play(m, () => 'miss'); const ca = (id, b) => contactAt(m, id, b);
  const st = shuttleState(m, m.points[0].beat + 0.6, { contactAt: ca }); assert.ok(st.visible && st.falling); assert.equal(st.y, STAGE.floorY); });
```

- [ ] **Step 2: 실패를 확인한다**: `npm test`가 FAIL.
- [ ] **Step 3: 세 파일을 구현한다.** 이동 구간 계산은 공 목록을 순서대로 훑으며 선수별 `{beat, x}` 이동 목록을 만드는 방식이다. 경기마다 한 번 만들어 두고 `match.shots.length`가 바뀌면 다시 만든다.
- [ ] **Step 4: 통과를 확인한다**: `npm test`가 PASS. 네트 테스트가 실패하면 `ARC`와 서브 자세만 조정한다.
- [ ] **Step 5: 커밋한다**: `feat: add court layout, player movement and shuttle arcs`

### Task 9: 소리

**Files:** Create `src/audio/music.js`, `src/audio/sfxEvents.js`, `src/audio/scheduler.js`, `src/audio/synth.js`, `src/audio/engine.js` · Test `tests/music.test.js`, `tests/sfxEvents.test.js`, `tests/scheduler.test.js`

**Interfaces:**
- Produces (`src/audio/music.js`)
  - `musicEvents(fromBeat, toBeat, bpmAt) => { beat, voice, midi?, midis?, durBeats, vel }[]`
    - `voice`는 `'kick'|'snare'|'hat'|'bass'|'chord'|'lead'`. 8분음표 격자에서 [from, to) 구간만 낸다.
    - 킥: 마디의 0·2박. 스네어: 1·3박. 하이햇: 매 8분음표.
    - 베이스: 매 8분음표에 코드 근음(옥타브를 번갈아).
    - 코드: 마디의 0·2박, `bpmAt(beat) ≥ 100`일 때만.
    - 멜로디: 8분음표 아르페지오, `bpmAt(beat) ≥ 115`일 때만.
    - 진행: 8마디 `C, Am, F, G, C, Am, Dm, G`(다장조). 멜로디는 직접 만든다.
- Produces (`src/audio/sfxEvents.js`)
  - `sfxEvents(match, fromBeat, toBeat, handedness) => { beat, sound, gain }[]`: [from, to) 구간만, beat 순으로 정렬해서 반환
  - sound 이름: `cue_long cue_mid cue_short cue_smashDown cue_pushDown hit bounce stepLeft stepRight whoosh jump pointUs pointThem chance fanfare`
  - **공 S의 hitBeat에 내는 소리**
    - hitter가 `'me'`이고 serve가 아니면 내지 않는다(세션이 탭할 때 바로 낸다).
    - 받는 팀이 us면 `cue_${flight}`. gain은 받는 사람이 me면 1, 아니면 0.5.
    - 그 밖(우리 편이 상대에게 보내는 공, 내 서브 포함)은 `hit`, gain 0.6.
  - **받는 사람의 박 소리** (모든 공)
    - `S.hitBeat`: `bounce`
    - `+1`: 반대발 step
    - 4박 동작이면 `+2`: 라켓발 step. `+3`: highClear는 `whoosh`, smash는 `jump`.
    - step 이름은 `footSide(foot, 받는 사람이 me면 handedness, 아니면 'right')`로 정한다(`stepLeft`/`stepRight`).
    - gain은 받는 사람이 me면 1, 아니면 0.35.
  - **득점과 찬스**
    - 득점 P: `P.beat + 1`에 `pointUs`/`pointThem`
    - 찬스 이벤트: 그 beat에 `chance`
    - 경기 끝: `endBeat + 4`에 `fanfare`
- Produces (`src/audio/scheduler.js`)
  - `createScheduler({ tempoMap, now, lookaheadSec, collect, play })`
    - `collect(fromBeat, toBeat)`는 `{beat}` 이벤트 배열을, `play(event, time)`는 `stop()`이 있는 노드 배열을 돌려준다.
  - `.tick()`: `[cursor, beatAt(now() + lookaheadSec))` 구간의 이벤트를 각각 `tempoMap.timeAt(beat)` 시각에 `play`하고, cursor를 그 끝으로 옮긴다.
  - `.cancelAfter(time)`: 예약 시각이 time보다 뒤인 노드를 `stop()`하고 목록에서 뺀다.
  - `.seek(beat)`: cursor를 그 박으로 옮긴다.
  - 예약 시각이 `now − 1`보다 이전인 노드는 목록에서 정리한다.
- Produces (`src/audio/synth.js`)
  - `createVoices(ctx, { music, sfx }) => Record<string, (time, opts?) => AudioScheduledSourceNode[]>`
  - 목록: 위 voice와 sound 전부, 그리고 `click`, `hitPerfect`, `miss`, `drop`. 모두 오실레이터·노이즈 버퍼·게인 엔벨로프로 합성한다.
  - 공 신호음 5개는 음높이와 길이가 확실히 달라야 한다.
    - `cue_long`: 높은 "퐁" + 올라가는 휘파람 0.25s
    - `cue_mid`: 중간 "퐁" + 짧은 휘파람
    - `cue_short`: 가벼운 "똑" + 낮고 짧은 휘파람
    - `cue_smashDown`: 노이즈 "팡!" + 떨어지는 음
    - `cue_pushDown`: 짧고 건조한 "탁"
  - `stepLeft`와 `stepRight`는 음높이가 다르다.
- Produces (`src/audio/engine.js`)
  - `createAudioEngine() => { ctx, voices, unlock(): Promise<void>, latency(): number, setMuted(m): void, suspend(): Promise<void>, resume(): Promise<void> }`
  - 버스: master gain → music bus(0.45)와 sfx bus(1.0)
  - `unlock()`: 첫 사용자 탭에서 `ctx.resume()`, 무음 버퍼를 한 번 재생, `navigator.audioSession`이 있으면 `type = 'playback'`
  - `latency()` = `(ctx.outputLatency || 0) + (ctx.baseLatency || 0)`

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```js
// tests/music.test.js
const flat = bpm => () => bpm;
test('한 마디 드럼', () => { const ev = musicEvents(0, 4, flat(90));
  assert.deepEqual(ev.filter(e => e.voice === 'kick').map(e => e.beat), [0, 2]); assert.deepEqual(ev.filter(e => e.voice === 'snare').map(e => e.beat), [1, 3]);
  assert.equal(ev.filter(e => e.voice === 'hat').length, 8); });
test('템포가 오르면 악기 층이 늘어난다', () => { const v = bpm => new Set(musicEvents(0, 4, flat(bpm)).map(e => e.voice));
  assert.ok(!v(90).has('chord') && !v(90).has('lead')); assert.ok(v(100).has('chord') && !v(100).has('lead')); assert.ok(v(115).has('lead')); });
test('범위는 [from, to)', () => { const ev = musicEvents(1.5, 3, flat(90)); assert.ok(ev.every(e => e.beat >= 1.5 && e.beat < 3)); assert.ok(ev.some(e => e.beat === 1.5)); });
test('구간을 나눠도 같은 결과', () => assert.deepEqual([...musicEvents(0, 2.3, flat(120)), ...musicEvents(2.3, 8, flat(120))], musicEvents(0, 8, flat(120))));

// tests/sfxEvents.test.js — seed 1: 8박 opp1 서브 → 내 하이 클리어(hit 12)
const fresh = () => { const m = createMatch({ seed: 1 }); m.start(0); return m; };
test('상대 서브: 길게 신호음과 내 하이 클리어 박 소리', () => { const ev = sfxEvents(fresh(), 0, 12, 'right'); const at = b => ev.filter(e => e.beat === b).map(e => e.sound).sort();
  assert.deepEqual(at(8), ['bounce', 'cue_long']); assert.deepEqual(at(9), ['stepLeft']); assert.deepEqual(at(10), ['stepRight']); assert.deepEqual(at(11), ['whoosh']); });
test('왼손잡이는 발 소리가 바뀐다', () => { const ev = sfxEvents(fresh(), 9, 11, 'left'); assert.deepEqual(ev.map(e => e.sound), ['stepRight', 'stepLeft']); });
test('범위 밖 이벤트는 없다', () => assert.ok(sfxEvents(fresh(), 9, 10, 'right').every(e => e.beat >= 9 && e.beat < 10)));
test('득점 소리는 다음 박', () => { const m = fresh(); m.resolvePlayer('miss'); assert.ok(sfxEvents(m, 12, 14, 'right').some(e => e.beat === 13 && e.sound === 'pointThem')); });

// tests/scheduler.test.js — 60BPM이면 1박 = 1초
function rig(beats) { const played = [], nodes = []; let t = 0; const tempoMap = new TempoMap({ beat: 0, time: 0, bpm: 60 });
  const s = createScheduler({ tempoMap, now: () => t, lookaheadSec: 0.12, collect: (a, b) => beats.filter(x => x >= a && x < b).map(beat => ({ beat })),
    play: (e, time) => { played.push(e.beat); const n = { time, stopped: false, stop() { this.stopped = true; } }; nodes.push(n); return [n]; } });
  return { s, played, nodes, setNow: v => { t = v; } }; }
test('미리보기 범위 안의 이벤트를 한 번씩', () => { const r = rig([0, 0.1, 0.5]); r.s.tick(); assert.deepEqual(r.played, [0, 0.1]); r.s.tick(); assert.equal(r.played.length, 2);
  r.setNow(0.45); r.s.tick(); assert.deepEqual(r.played, [0, 0.1, 0.5]); });
test('cancelAfter는 그 뒤 예약만 멈춘다', () => { const r = rig([0, 0.1]); r.s.tick(); r.s.cancelAfter(0.05); assert.deepEqual(r.nodes.map(n => n.stopped), [false, true]); });
test('seek하면 그 박부터 다시 예약', () => { const r = rig([0, 0.1]); r.s.tick(); r.s.seek(0); r.s.tick(); assert.equal(r.played.length, 4); });
```

- [ ] **Step 2: 실패를 확인한다**: `npm test`가 FAIL.
- [ ] **Step 3: `music.js`, `sfxEvents.js`, `scheduler.js`를 구현하고, 이어서 `synth.js`와 `engine.js`를 구현한다.** 뒤의 두 파일은 브라우저 전용이라 테스트하지 않는다.
- [ ] **Step 4: 통과를 확인한다**: `npm test`가 PASS, `npm run build`가 성공.
- [ ] **Step 5: 소리를 확인한다**
  - 임시 확인용으로 `src/main.js`에 다음을 넣는다: 화면을 탭하면 `unlock()`하고 음악 4마디와 신호음 5개를 1박 간격으로 예약한다.
  - `npm run dev`로 띄우고 내장 브라우저에서 탭한 뒤, 콘솔 오류가 없는지 확인한다.
  - 확인이 끝나면 임시 코드를 지운다.
- [ ] **Step 6: 커밋한다**: `feat: add synthesized music, cue sounds and lookahead scheduler`

### Task 10: 그리기

**Files:** Create `src/render/stage.js`, `court.js`, `character.js`, `effects.js`, `hudView.js`, `hud.js`, `renderer.js`, `poseSheet.js` · Modify `src/main.js` · Test `tests/hudView.test.js`

**Interfaces:**
- Consumes: `STAGE`, `actorState`, `contactAt`, `poseAt`, `solveSkeleton`, `shuttleState`, `stepLabels`, `footSteps`, `footSide`, `footName`, `bannerText`, `MOTION_BEATS`
- Produces (`src/render/stage.js`)
  - `createStage(canvas) => { ctx, resize(), begin() }`
  - devicePixelRatio를 반영하고, 1600×900을 화면에 맞춰 확대한 뒤 가운데 레터박스로 놓는다. `begin()`이 변환을 설정한다.
- Produces (`src/render/court.js`)
  - `drawCourt(ctx)`: 파스텔 하늘 배경, 바닥, 코트 선, 네트(`STAGE.netX`, `netTopY`)
- Produces (`src/render/character.js`)
  - `PALETTES`: `me`, `partner`, `opp1`, `opp2`
  - `drawCharacter(ctx, { x, facing, pose, palette, handedness, isMe, expression, footFlash })`
    - `expression`: `'normal'|'happy'|'surprised'`
    - `footFlash`: `{ foot: 'racket'|'other', age } | null`
  - 그리는 순서: 반대 팔 → 반대 다리 → 몸통·머리 → 라켓 쪽 다리 → 라켓 팔·라켓(항상 맨 앞)
  - 모양: 외곽선 6px `#2B2340`, 팔다리 두께 22, 끝은 둥글게, 관절에 작은 원
  - 나만 쓰는 표시
    - 신발과 라켓 손목밴드: `footSide`와 라켓 손 쪽에 따라 왼쪽 `#3A7BFF`, 오른쪽 `#FF4D4D`
    - 머리 위 `'나'` 화살표
    - footFlash가 `age < 0.5`인 동안: 그 발에 반짝임, 발밑에 `footName` 글씨
  - 컴퓨터 캐릭터는 흰 신발.
- Produces (`src/render/effects.js`)
  - `createEffects() => { dust(x, y), stars(x, y), shake(power), update(dtSec), draw(ctx), offset() }`
- Produces (`src/render/hudView.js`, 순수 함수)
  - `hudView({ match, beat, handedness, lastJudgment }) => { score, bpm, streak, chanceStreak, chance, banner, guide, judgment }`
  - `score` = `match.scoreAt(beat)`
  - `banner`
    - 찬스 이벤트 e가 있고 `e.beat ≤ beat < e.beat + 2`면 `'찬스!'`(가장 우선)
    - 아니면, 내가 받는 공 S가 `S.hitBeat ≤ beat < S.hitBeat + 1.5`일 때 `bannerText(S.receiveMotion, S.side)`
    - 그 밖은 `null`
  - `guide`: 내가 받는 공 S가 진행 중(`S.hitBeat ≤ beat < S.receiveBeat + 0.5`)일 때
    - `labels = stepLabels(...)`, `active = true`
    - `index = min(floor(beat − S.hitBeat), 박수)`
    - `colors[i]`: 발 칸은 `footSide` 색, 그 밖은 `null`
    - `hitRing = clamp(S.receiveBeat − beat, 0, 1)`
    - 파트너가 받는 공만 진행 중이면 같은 내용에 `active = false`. 둘 다 아니면 `null`.
  - `judgment`: `lastJudgment = { text, beat }`이고 1박이 지나지 않았으면 그대로, 아니면 `null`
- Produces (`src/render/hud.js`)
  - `drawHud(ctx, view)`
    - 위 가운데: 점수판 `나 1 : 0 상대`(복식은 `우리`)
    - 오른쪽 위: `♩=96`
    - 점수판 아래: ●○ 연속 게이지 `chanceStreak`칸
    - 가운데: 큰 배너
    - 아래: 박자 안내 막대(지금 칸 강조, HIT 칸은 크게 그리고 줄어드는 고리)
    - 내 캐릭터 옆: 판정 문구
- Produces (`src/render/renderer.js`)
  - `createRenderer(canvas) => { resize(), draw(frame) }`
  - `frame = { match, beat, handedness, swingBeats, lastJudgment }`
  - 선수마다 `actorState`와 `poseAt`으로 `drawCharacter`를 부르고, `shuttleState`(꼬리 포함), effects, HUD를 그린다.
  - 표정
    - 나: 완벽 판정 뒤 1박 동안 `happy`, 실패 뒤 다음 서브까지 `surprised`
    - 상대: whiff 뒤 `surprised`
  - 효과는 박이 바뀌는 것을 보고 직접 일으킨다: 발 딛는 박에 dust, 완벽 판정에 stars, 결정타 득점에 shake.
- Produces (`src/render/poseSheet.js`)
  - `drawPoseSheet(ctx, handedness)`: 행은 하이 클리어, 스매시, 언더 클리어(포핸드), 언더 클리어(백핸드), 푸쉬. 열은 각 키프레임과 타점. 칸마다 stepLabels 글씨를 쓴다.
  - `src/main.js`: URL에 `?poses`가 있으면 이것만 그린다. `&left`를 붙이면 왼손잡이로 그린다.

- [ ] **Step 1: 실패하는 테스트를 작성한다**

```js
const fresh = () => { const m = createMatch({ seed: 1 }); m.start(0); return m; };
test('내가 받을 때 안내 막대가 박자를 따라간다', () => { const v = hudView({ match: fresh(), beat: 9.2, handedness: 'right', lastJudgment: null });
  assert.deepEqual(v.guide.labels, ['바운스', '왼발', '오른발', '내리기', 'HIT']); assert.equal(v.guide.index, 1); assert.equal(v.guide.active, true);
  assert.equal(v.guide.colors[1], '#3A7BFF'); assert.equal(v.guide.colors[2], '#FF4D4D'); assert.equal(v.banner, '하이 클리어!'); });
test('왼손잡이 색', () => { const v = hudView({ match: fresh(), beat: 9.2, handedness: 'left', lastJudgment: null }); assert.equal(v.guide.colors[1], '#FF4D4D'); });
test('HIT 고리는 마지막 1박 동안 줄어든다', () => { const g = b => hudView({ match: fresh(), beat: b, handedness: 'right', lastJudgment: null }).guide.hitRing;
  assert.equal(g(11), 1); assert.equal(g(11.5), 0.5); assert.equal(g(12), 0); });
test('랠리 사이에는 안내가 없다', () => { const m = fresh(); m.resolvePlayer('miss'); assert.equal(hudView({ match: m, beat: 15, handedness: 'right', lastJudgment: null }).guide, null); });
test('찬스 배너', () => { const m = createMatch({ seed: 2 }); m.start(0); play(m, () => 'good');
  assert.equal(hudView({ match: m, beat: m.chanceEvents[0].beat + 0.5, handedness: 'right', lastJudgment: null }).banner, '찬스!'); });
test('점수는 박 기준', () => { const m = fresh(); m.resolvePlayer('miss'); assert.deepEqual(hudView({ match: m, beat: 12.5, handedness: 'right', lastJudgment: null }).score, { us: 0, them: 1 }); });
```

- [ ] **Step 2: 실패를 확인한다**: `npm test`가 FAIL.
- [ ] **Step 3: `hudView.js`를 구현하고 테스트를 통과시킨 뒤, 나머지 그리기 파일과 `?poses` 경로를 구현한다.**
- [ ] **Step 4: 자세 시트를 화면에서 확인한다**
  - `npm run dev`로 띄우고, 내장 브라우저를 844×390으로 맞춰 `/?poses`와 `/?poses&left`를 스크린숏한다.
  - 다음을 맨눈으로 구분할 수 있으면 통과다.
    - 하이 클리어 3박: 라켓 헤드가 엉덩이까지 내려감
    - 스매시 3박: 점프
    - 언더 클리어 1박: 헤드가 아래
    - 푸쉬 1박: 헤드가 대각선 위
    - 발 색과 손목밴드 색
- [ ] **Step 5: 통과를 확인한다**: `npm test`와 `npm run build`가 성공.
- [ ] **Step 6: 커밋한다**: `feat: draw cartoon court, characters, shuttle and rhythm HUD`

### Task 11: 경기 세션

**Files:** Create `src/game/session.js` · Modify `src/main.js`(임시 진입: 탭하면 저장된 설정으로 바로 경기. Task 12에서 화면 흐름으로 바꾼다)

**Interfaces:**
- Consumes: Task 1~10의 모든 공개 함수
- Produces
  - `startSession({ canvas, audio, settings, config = CONFIG, autoplay = false, seed = Date.now() >>> 0, onEnd, onPauseChange }) => { pause(), resume(): Promise<void>, stop(), get paused() }`
  - `onEnd(summary)`: 들리는 박이 `match.endBeat + resultDelayBeats`에 이르면 한 번 부른다.

**동작:**
- **시작**
  - `match = createMatch({ mode: settings.mode, seed, config })`, `match.start(0)`
  - `tempoMap = new TempoMap({ beat: 0, time: ctx.currentTime + startLeadSec, bpm: startBpm })`, 이어서 `syncTempo`
  - scheduler 설정
    - `collect`: `musicEvents`와 `sfxEvents`를 합친다.
    - `play`: `audio.voices[...]`를 부른다.
  - `setInterval(tickMs)`과 매 프레임마다 `syncTempo` → `scheduler.tick()`을 실행한다.
- **입력**
  - canvas `pointerdown`(`preventDefault`)과 키보드 Space를 받는다.
  - 탭이 오면 `classifyTap`을 부른다. `null`이면 무시한다.
  - perfect·good
    1. 그 자리에서 `hit` 또는 `hitPerfect`를 `ctx.currentTime`에 낸다.
    2. `swingBeats.set(shot.id, 지금 들리는 박)`
    3. `match.resolvePlayer(verdict)`, 판정 문구는 `완벽!`/`좋아!`
  - early·late
    1. `swingBeats`를 기록한다.
    2. `miss` 소리를 낸다.
    3. `resolvePlayer('miss')`, 판정 문구는 `빨라요`/`늦어요`
  - 처리가 끝나면 곧바로 `syncTempo`와 `scheduler.tick()`을 실행한다.
- **매 프레임**
  - `expiredShot`이 있으면 `miss` 소리, `resolvePlayer('miss')`, 판정 문구 `놓쳤어요`.
  - `autoplay`면 대기 공이 들리는 시각이 되었을 때 perfect로 처리한다(소리 포함).
  - 렌더 박은 `heardBeat(tempoMap, ctx.currentTime, audio.latency())`다. 카운트 중에는 멈춘 박을 쓴다.
- **멈춤** `pause()`
  - 이미 멈췄으면 무시한다.
  - `frozenBeat = 들리는 박`, `pausedAt = ctx.currentTime`
  - `audio.suspend()`, `onPauseChange(true)`
  - `document`의 `visibilitychange`(hidden)와 `pagehide`에서 부른다.
- **이어 하기** `resume()`
  1. `await audio.resume()`
  2. `beatSec = 60 / bpmAt(frozenBeat)`, `t0 = ctx.currentTime + 0.1`
  3. `scheduler.cancelAfter(pausedAt)`
  4. `tempoMap.shift(t0 + 4 × beatSec − tempoMap.timeAt(frozenBeat))`
  5. `scheduler.seek(frozenBeat)`
  6. `click`을 `t0 + k × beatSec`(k = 0..3)에 예약한다.
  7. 들리는 박이 `frozenBeat`에 이를 때까지 화면을 멈춰 둔다.
  8. `onPauseChange(false)`
- **끝내기** `stop()`: interval과 animation frame을 해제하고, 리스너를 지우고, `scheduler.cancelAfter(-Infinity)`.

- [ ] **Step 1: `session.js`를 구현하고 `src/main.js`에 임시 진입을 연결한다.** URL `?autoplay`는 `autoplay = true`로 넘긴다.
- [ ] **Step 2: 기존 테스트가 깨지지 않았는지 확인한다**: `npm test`가 PASS.
- [ ] **Step 3: 자동 경기를 확인한다**
  - `npm run dev`로 띄운다. 내장 브라우저를 844×390으로 맞추고 `/?autoplay`를 열어 탭한다.
  - 30초 간격으로 스크린숏 3장을 찍고, 콘솔 오류가 없는지 본다.
  - 다음이 보여야 한다: 박자 안내 막대 진행, 셔틀 궤적, 발 글씨, `찬스!` 배너, 득점, 경기 끝의 `onEnd` 콘솔 출력.
  - 복식(설정 mode를 doubles로 바꿔서)도 같은 방법으로 확인한다.
- [ ] **Step 4: 멈춤과 이어 하기를 확인한다**
  - 경기 중 콘솔에서 `pause()`를 부르고, 2초 뒤 `resume()`을 부른다.
  - 4번의 클릭 소리 예약, 화면이 멈췄다가 이어지는 것, 점수가 그대로인 것을 확인한다.
- [ ] **Step 5: 커밋한다**: `feat: wire game session with judging, scheduling and pause count-in`

### Task 12: 화면 흐름과 README

**Files:** Create `src/screens/title.js`, `setup.js`, `calibrate.js`, `pause.js`, `result.js`, `README.md` · Modify `src/main.js`, `src/styles.css`, `index.html`

**Interfaces:**
- Consumes: `startSession`, `createAudioEngine`, `loadSettings`/`saveSettings`, `calibrationFromTaps`, `eventToAudioTime`, `summarize` 결과, `drawCharacter` + `READY`(타이틀 그림)
- Produces
  - 각 화면은 `showX(root, props) => cleanup()` 꼴이다.
  - 화면은 DOM 오버레이 `<section class="screen">`로 만든다. 버튼은 최소 높이 56px, 글자 22px 이상.

**화면 내용:**
- **title**
  - 제목 `셔틀 비트`, READY 자세 캐릭터 하나
  - `시작하기` 버튼(누르면 `audio.unlock()`)
  - 안내 `소리를 켜고(이어폰 권장) 해 주세요`
- **setup**
  - 손잡이 토글 `오른손`/`왼손`, 아래에 범례 `파랑 = 왼쪽 · 빨강 = 오른쪽`
  - 경기 토글 `1대1`/`2대2`
  - `타이밍 보정` 버튼(지금 값 표시, 예: `보정 +40ms`)
  - `경기 시작` 버튼
  - 값이 바뀔 때마다 `saveSettings(localStorage)`. `localStorage` 접근은 try/catch로 감싸 `undefined`로 대체한다.
- **calibrate**
  - 안내: `삑 소리에 맞춰 화면을 탭하세요`, `블루투스 이어폰이면 꼭 해 주세요`
  - 시작하면 1초 뒤부터 `calibration.bpm` 박자로 `clicks`번 `click`을 예약하고, 탭 시각을 `eventToAudioTime`으로 모은다.
  - 마지막 클릭 1초 뒤 `calibrationFromTaps`를 부른다.
    - `null`이면 `탭이 부족해요. 다시 해 볼까요?`
    - 값이 나오면 그 값을 보여 주고 `저장`, `다시`, `초기화`(0으로) 버튼을 띄운다.
- **pause**
  - 버튼: `계속하기`, `그만하기`(타이틀로)
  - 경기 중 왼쪽 위에 일시정지 버튼과 소리 켜기/끄기 버튼(`setMuted`)을 DOM으로 둔다.
- **result**
  - 승패 문구 `이겼어요!`/`아쉽게 졌어요`, 점수
  - 완벽/좋아/실패 개수
  - 동작별 줄(예: `하이 클리어 8/9 (89%)`, 기록이 없으면 `—`)
  - comment
  - `다시 하기`(같은 설정으로 새 경기), `처음으로`
- **`src/main.js`**
  - 라우터: title → setup → 경기 → result. `audio`는 첫 `시작하기` 탭에서 만든다.
  - `?poses`와 `?autoplay`를 유지한다. Task 11의 임시 진입은 지운다.
- **`src/styles.css`**
  - 캔버스는 전체 화면, `touch-action: none; user-select: none`
  - `@media (orientation: portrait)`에서 캔버스 위에 `가로로 돌리면 더 크게 보여요`를 띄운다.
  - 색 토큰과 Jua 글꼴
- **`README.md`** (한국어)
  - 실행: `npm install`, `npm run dev`. 휴대폰은 같은 Wi-Fi에서 Network 주소로 접속한다.
  - 테스트와 빌드
  - 조작과 규칙: 동작 박자 표, 판정, 찬스, 3점
  - `src/config.js` 항목 설명
  - 디버그 주소 `?poses`, `?autoplay`
  - 저작권 메모: 모든 그림·소리는 코드로 만들었고, Jua 글꼴은 SIL OFL이다.

- [ ] **Step 1: 화면 파일들과 main 라우터, 스타일, README를 구현한다.**
- [ ] **Step 2: 기존 테스트를 확인한다**: `npm test` PASS, `npm run build` 성공.
- [ ] **Step 3: 내장 브라우저에서 흐름을 확인한다** (844×390, 390×844 각각)
  - 타이틀 → 준비에서 `왼손` 선택 → 경기에서 안내 막대가 `바운스 · 오른발 · 왼발 …` 순서로 나오는지 본다(`?autoplay` 함께 사용).
  - 결과 화면 → `다시 하기` → `처음으로`.
  - 타이밍 보정 화면에서 탭을 2번만 하면 `탭이 부족해요` 문구가 나오는지 본다.
  - 세로 화면에서 안내 문구가 보이는지 본다.
  - 새로고침 뒤에도 설정이 유지되는지 본다.
- [ ] **Step 4: 커밋한다**: `feat: add title, setup, calibration, pause and result screens`

### Task 13: 최종 확인

**Files:** 없음(발견한 문제만 고친다)

- [ ] **Step 1**: `npm test`가 전부 PASS, `npm run build`가 성공하는지 출력으로 확인한다.
- [ ] **Step 2**: 내장 브라우저(844×390)에서 단식과 복식을 `?autoplay`로 결과 화면까지 진행한다. 결과가 3:0이고 콘솔 오류가 없어야 한다.
- [ ] **Step 3**: 직접 클릭으로 한 경기를 한다. 박자에 맞춘 클릭이 완벽이나 좋아로, 엉뚱한 클릭이 무시 또는 실패로 나오는지 본다. 일부러 놓쳐서 0:3 패배도 확인한다.
- [ ] **Step 4**: 설계 13절의 완료 기준을 하나씩 대조해 결과를 적는다. 브라우저에서 확인할 수 없는 것은 "실제 휴대폰 확인 필요"로 따로 적는다: iOS 무음 스위치, 블루투스 이어폰 지연, 실제 터치 지연.
- [ ] **Step 5**: 고친 것이 있으면 커밋한다: `fix: ...`
