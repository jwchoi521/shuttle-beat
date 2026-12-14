import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../src/core/summary.js';
import { createMatch } from '../src/core/match.js';
import { play } from './helpers.js';

test('모두 성공', () => { const m = createMatch({ seed: 2 }); m.start(0); play(m, () => 'perfect'); const r = summarize(m);
  assert.equal(r.won, true); assert.equal(r.miss, 0); assert.deepEqual(r.motions.map(x => x.motion), ['highClear', 'underClear', 'smash', 'push', 'hairpin']);
  assert.equal(r.comment, '발과 라켓이 박자에 딱 붙었어요!'); });
test('모두 실패', () => { const m = createMatch({ seed: 1 }); m.start(0); play(m, () => 'miss'); const r = summarize(m);
  assert.equal(r.won, false); assert.equal(r.motions[0].rate, 0); assert.equal(r.motions[2].rate, null); assert.equal(r.comment, '천천히 소리를 들으며 다시 해 봐요.'); });
