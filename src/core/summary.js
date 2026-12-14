// 결과 화면용 요약.
import { MOTION_NAMES } from './motions.js';

const ORDER = ['highClear', 'underClear', 'smash', 'push', 'hairpin'];

function commentFor(rate) {
  if (rate >= 0.9) return '발과 라켓이 박자에 딱 붙었어요!';
  if (rate >= 0.7) return '몸이 박자를 기억하기 시작했어요.';
  if (rate >= 0.5) return '좋은 출발이에요. 한 판 더?';
  return '천천히 소리를 들으며 다시 해 봐요.';
}

export function summarize(match) {
  let perfect = 0, good = 0, miss = 0;
  const motions = ORDER.map((motion) => {
    const s = match.stats[motion];
    perfect += s.perfect; good += s.good; miss += s.miss;
    const total = s.perfect + s.good + s.miss;
    const success = s.perfect + s.good;
    return { motion, name: MOTION_NAMES[motion], total, success, rate: total ? success / total : null };
  });
  const total = perfect + good + miss;
  return {
    us: match.score.us,
    them: match.score.them,
    won: match.winner === 'us',
    perfect, good, miss,
    motions,
    comment: commentFor(total ? (perfect + good) / total : 0),
  };
}
