// 손잡이·타이밍 보정 저장(경기는 언제나 1대1). 저장소가 없거나 값이 깨져도 기본값으로 동작한다.
import { CONFIG } from '../config.js';

export const SETTINGS_KEY = 'shuttle-beat:settings';
export const DEFAULT_SETTINGS = Object.freeze({ handedness: 'right', mode: 'singles', calibrationMs: 0 });

function readRaw(storage) {
  try {
    const text = storage?.getItem(SETTINGS_KEY);
    const v = text ? JSON.parse(text) : null;
    return v && typeof v === 'object' ? v : {};
  } catch {
    return {};
  }
}

export function loadSettings(storage) {
  const raw = readRaw(storage);
  const max = CONFIG.calibration.maxOffsetMs;
  const cal = Number.isFinite(raw.calibrationMs) ? Math.round(Math.max(-max, Math.min(max, raw.calibrationMs))) : 0;
  return {
    handedness: raw.handedness === 'left' || raw.handedness === 'right' ? raw.handedness : DEFAULT_SETTINGS.handedness,
    mode: DEFAULT_SETTINGS.mode, // 2대2는 없앴다: 예전에 2대2로 저장했어도 1대1
    calibrationMs: cal,
  };
}

export function saveSettings(storage, settings) {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}
