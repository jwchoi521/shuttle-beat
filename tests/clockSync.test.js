import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateOffset, serverToAudio } from '../src/net/clockSync.js';

test('왕복 시간이 가장 짧은 표본으로 서버 시계 차이를 구한다', () => {
  const samples = [
    { sent: 100, received: 300, server: 5250 },
    { sent: 400, received: 440, server: 5420 },
    { sent: 500, received: 620, server: 5600 },
  ];
  assert.equal(estimateOffset(samples), 5420 - 420);
});

test('표본이 없으면 null', () => assert.equal(estimateOffset([]), null));

test('서버 시각을 오디오 시계 시각으로 바꾼다', () => {
  // 서버 = 로컬 + 1000ms, 지금 로컬 2000ms일 때 오디오 시계 10초
  assert.equal(serverToAudio({ serverMs: 3500, offsetMs: 1000, perfNowMs: 2000, audioNow: 10 }), 10.5);
});
