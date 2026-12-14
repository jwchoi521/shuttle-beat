// 배드민턴 5동작의 박자, 공 종류, 발 표시. 설계 3·4절, 헤어핀은 2026-12-03 헤어핀 설계.

// 헤어핀은 1.5박: 1박에 반대발, 반 박 뒤(엇박)에 HIT.
export const MOTION_BEATS = { highClear: 4, smash: 4, underClear: 2, push: 2, hairpin: 1.5 };

export const MOTION_NAMES = { highClear: '하이 클리어', smash: '스매시', underClear: '언더 클리어', push: '푸쉬', hairpin: '헤어핀' };

// drop: 하이 클리어가 네트 앞으로 떨어짐, net: 헤어핀끼리, netLift: 헤어핀을 받는 사람이 들어 올림.
const RECEIVE = {
  long: 'highClear', mid: 'smash', short: 'push', smashDown: 'underClear', pushDown: 'underClear',
  drop: 'hairpin', net: 'hairpin', netLift: 'underClear',
};
const SEND = {
  serve: ['long'],
  highClear: ['long', 'mid', 'short', 'drop'],
  underClear: ['long'],
  smash: ['smashDown'],
  push: ['pushDown'],
  hairpin: ['net', 'netLift'],
};

export const FLIGHTS = Object.keys(RECEIVE);

export function receiveMotionFor(flight) {
  return RECEIVE[flight];
}

export function flightsFrom(motion) {
  return [...SEND[motion]];
}

// 오른손잡이: 라켓 쪽 발 = 오른발, 반대 발 = 왼발. 왼손잡이는 반대.
export function footSide(foot, handedness) {
  const racketSide = handedness === 'left' ? 'left' : 'right';
  if (foot === 'racket') return racketSide;
  return racketSide === 'right' ? 'left' : 'right';
}

export function footName(foot, handedness) {
  return footSide(foot, handedness) === 'left' ? '왼발' : '오른발';
}

// 1박에 반대 발, 2박에 라켓 쪽 발(2박 동작은 2박이 hit이면서 라켓 발 딛기). 헤어핀은 1.5박(hit)에 라켓 발.
export function footSteps(motion) {
  return [{ beat: 1, foot: 'other' }, { beat: motion === 'hairpin' ? 1.5 : 2, foot: 'racket' }];
}

// 안내 막대 칸마다의 박(마지막 칸 = HIT).
export function stepBeats(motion) {
  if (motion === 'hairpin') return [0, 1, 1.5];
  return Array.from({ length: MOTION_BEATS[motion] + 1 }, (_, i) => i);
}

export function stepLabels(motion, handedness) {
  const other = footName('other', handedness);
  const racket = footName('racket', handedness);
  switch (motion) {
    case 'highClear': return ['바운스', other, racket, '내리기', 'HIT'];
    case 'smash': return ['바운스', other, racket, '점프', 'HIT'];
    case 'underClear': return ['바운스', `${other}·팔 뻗기`, 'HIT'];
    case 'push': return ['바운스', `${other}·라켓 들기`, 'HIT'];
    case 'hairpin': return ['바운스', `${other}·각도`, 'HIT'];
    default: throw new Error(`unknown motion: ${motion}`);
  }
}

export function bannerText(motion) {
  return `${MOTION_NAMES[motion]}!`;
}
