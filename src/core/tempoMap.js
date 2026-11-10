// 박(beat) ↔ 시각(초) 변환. 구간마다 템포가 일정한 템포 맵.
export class TempoMap {
  constructor({ beat = 0, time, bpm }) {
    this.segments = [{ beat, time, bpm }];
  }

  #segmentForBeat(beat) {
    const segs = this.segments;
    for (let i = segs.length - 1; i > 0; i--) if (segs[i].beat <= beat) return segs[i];
    return segs[0];
  }

  #segmentForTime(time) {
    const segs = this.segments;
    for (let i = segs.length - 1; i > 0; i--) if (segs[i].time <= time) return segs[i];
    return segs[0];
  }

  timeAt(beat) {
    const s = this.#segmentForBeat(beat);
    return s.time + ((beat - s.beat) * 60) / s.bpm;
  }

  beatAt(time) {
    const s = this.#segmentForTime(time);
    return s.beat + ((time - s.time) * s.bpm) / 60;
  }

  bpmAt(beat) {
    return this.#segmentForBeat(beat).bpm;
  }

  setTempo(beat, bpm) {
    const last = this.segments[this.segments.length - 1];
    if (beat < last.beat) throw new RangeError(`tempo change at beat ${beat} is before ${last.beat}`);
    if (beat === last.beat) {
      const time = last.time;
      this.segments[this.segments.length - 1] = { beat, time, bpm };
      return;
    }
    this.segments.push({ beat, time: this.timeAt(beat), bpm });
  }

  shift(seconds) {
    for (const s of this.segments) s.time += seconds;
  }
}

// events[applied..]를 적용하고 적용된 개수를 돌려준다.
export function syncTempo(tempoMap, events, applied) {
  for (let i = applied; i < events.length; i++) tempoMap.setTempo(events[i].beat, events[i].bpm);
  return events.length;
}
