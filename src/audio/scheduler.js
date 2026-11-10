// 미리보기(lookahead) 예약기. 박 구간의 이벤트를 템포 맵 시각에 맞춰 한 번씩 예약한다.
export function createScheduler({ tempoMap, now, lookaheadSec, collect, play, startBeat = 0 }) {
  let cursor = startBeat;
  let nodes = [];
  return {
    tick() {
      const to = tempoMap.beatAt(now() + lookaheadSec);
      if (to <= cursor) return;
      for (const e of collect(cursor, to)) {
        const time = tempoMap.timeAt(e.beat);
        for (const node of play(e, time) || []) nodes.push({ node, time });
      }
      cursor = to;
      const t = now();
      nodes = nodes.filter((n) => n.time >= t - 1);
    },
    cancelAfter(time) {
      nodes = nodes.filter((n) => {
        if (n.time <= time) return true;
        try { n.node.stop(); } catch { /* 이미 멈춘 노드 */ }
        return false;
      });
    },
    seek(beat) {
      cursor = beat;
    },
    get cursor() {
      return cursor;
    },
  };
}
