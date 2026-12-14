// 코트 배치(화면 좌표, y는 아래로). 논리 화면 1600×900.
export const STAGE = Object.freeze({ w: 1600, h: 900, floorY: 760, netX: 800, netTopY: 520, courtL: 20, courtR: 1580 });

// 선수 엉덩이 x 자리. 우리 편은 왼쪽, 상대 편은 오른쪽(좌우 대칭).
export const SPOT_X = Object.freeze({
  us: { rear: 205, mid: 360, front: 470 },
  them: { rear: 1395, mid: 1240, front: 1130 },
});

export function spotForMotion(motion) {
  if (motion === 'highClear' || motion === 'smash') return 'rear';
  if (motion === 'underClear') return 'mid';
  if (motion === 'push' || motion === 'hairpin') return 'front';
  return 'mid';
}

export function complementSpot(spot) {
  return spot === 'rear' ? 'front' : 'rear';
}

export function facingOf(team) {
  return team === 'us' ? 1 : -1;
}

export function toScreen(local, x, facing) {
  return { x: x + local.x * facing, y: STAGE.floorY - local.y };
}
