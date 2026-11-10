// 배드민턴 4동작의 박자, 공 종류, 발 표시. 설계 3·4절.

export const MOTION_BEATS = { highClear: 4, smash: 4, underClear: 2, push: 2 };

export const MOTION_NAMES = { highClear: '하이 클리어', smash: '스매시', underClear: '언더 클리어', push: '푸쉬' };

const RECEIVE = { long: 'highClear', mid: 'smash', short: 'push', smashDown: 'underClear', pushDown: 'underClear' };
const SEND = {
  serve: ['long'],
  highClear: ['long', 'mid', 'short'],
  underClear: ['long'],
  smash: ['smashDown'],
  push: ['pushDown'],
};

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

// 1박에 반대 발, 2박에 라켓 쪽 발(2박 동작은 2박이 hit이면서 라켓 발 딛기).
export function footSteps(_motion) {
  return [{ beat: 1, foot: 'other' }, { beat: 2, foot: 'racket' }];
}

export function stepLabels(motion, handedness) {
  const other = footName('other', handedness);
  const racket = footName('racket', handedness);
  switch (motion) {
    case 'highClear': return ['바운스', other, racket, '내리기', 'HIT'];
    case 'smash': return ['바운스', other, racket, '점프', 'HIT'];
    case 'underClear': return ['바운스', `${other}·팔 뻗기`, 'HIT'];
    case 'push': return ['바운스', `${other}·라켓 들기`, 'HIT'];
    default: throw new Error(`unknown motion: ${motion}`);
  }
}

export function bannerText(motion, side) {
  if (motion === 'underClear' && side) return `${MOTION_NAMES.underClear} (${side === 'back' ? '백핸드' : '포핸드'})!`;
  return `${MOTION_NAMES[motion]}!`;
}
