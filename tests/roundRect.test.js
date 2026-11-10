import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ensureRoundRect } from '../src/render/roundRect.js';

test('roundRect가 없는 브라우저(iOS 15)에 경로 함수를 채운다', () => {
  const proto = {};
  ensureRoundRect(proto);
  const calls = [];
  const fake = new Proxy({}, { get: (_, k) => (...a) => calls.push([k, ...a]) });
  proto.roundRect.call(fake, 0, 0, 100, 40, 10);
  assert.equal(calls[0][0], 'moveTo');
  assert.equal(calls.filter((c) => c[0] === 'arcTo').length, 4);
  assert.equal(calls.at(-1)[0], 'closePath');
});

test('이미 있는 roundRect는 그대로 둔다', () => {
  const own = () => 'native';
  const proto = { roundRect: own };
  ensureRoundRect(proto);
  assert.equal(proto.roundRect, own);
  ensureRoundRect(undefined);
});
