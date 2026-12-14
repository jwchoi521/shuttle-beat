# 헤어핀 음악 위상 + 튜토리얼 박자 자 계획

**Spec:** docs/superpowers/specs/2026-12-03-hairpin-music-ruler-design.md
**실행:** 직접(인라인), 테스트 먼저. 확인 명령: `npm test`.

### Task 1: 음악 위상 (`src/audio/music.js`, `tests/music.test.js`)
- 테스트: `musicPhaseAt` — hairpinConfig 경기에서 헤어핀 HIT 박부터 0.5, 다음 헤어핀(정수 박)에서 0, 공이 없으면 0.
- 테스트: `musicEvents(..., phaseAt)` — 위상 0.5 구간의 킥이 x.5 박에 오고, 위상 0이면 기존과 같음; 바뀌는 곳에서 8분음표 하나 반복.
- 구현 후 `npm test` 통과.

### Task 2: 세션 연결 (`src/game/session.js`, `tests/session.test.js`, `tests/sessionNet.test.js`)
- 테스트: 혼자 하기에서 헤어핀 뒤 HIT 박에 킥 또는 스네어가 울린다.
- 테스트(기존 수정): 위상 0.5에서 멈추면 이어 하기 카운트가 반 박 위치, 엇박 HIT가 카운트 박 위.
- 테스트: 온라인에서 상대 판정이 늦게 와 새 공의 receiveBeat가 예약 구간 안이면, 그 뒤 음악이 새 위상으로 다시 예약된다.
- 구현 후 `npm test` 통과.

### Task 3: 박자 자 (`src/render/hudView.js`, `src/render/hud.js`, `tests/hudView.test.js`)
- 테스트: 튜토리얼 + 헤어핀이면 `ruler.at`/`hit 1.5`/`ghost 2`, 튜토리얼 아니면 또는 다른 동작이면 `null`.
- `hud.js`에 그리기. 브라우저에서 튜토리얼 헤어핀 화면 확인.

### 마무리
전체 테스트, 브라우저 확인, 리뷰, README 반영.
