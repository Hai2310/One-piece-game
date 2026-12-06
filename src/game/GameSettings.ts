import { useEffect, useState } from 'react';
import type { GraphicsQuality } from './types';

export type InputGroup = 'P1' | 'P2' | 'SYSTEM';

export type InputAction =
  | 'p1_up'
  | 'p1_down'
  | 'p1_left'
  | 'p1_right'
  | 'p1_jump'
  | 'p1_dash'
  | 'p1_light'
  | 'p1_heavy'
  | 'p1_guard'
  | 'p1_skill1'
  | 'p1_skill2'
  | 'p1_ult'
  | 'p1_awaken'
  | 'p1_transform_next'
  | 'p1_gear4_toggle'
  | 'p1_assist'
  | 'p1_tag'
  | 'p1_tag_alt'
  | 'p1_chase'
  | 'p1_awakened_super'
  | 'p1_desperation'
  | 'p1_finisher'
  | 'p1_kenbunshoku'
  | 'p1_form1'
  | 'p1_form2'
  | 'p1_form3'
  | 'p1_form4'
  | 'p1_form5'
  | 'p2_up'
  | 'p2_down'
  | 'p2_left'
  | 'p2_right'
  | 'p2_jump'
  | 'p2_dash'
  | 'p2_light'
  | 'p2_heavy'
  | 'p2_guard'
  | 'p2_skill1'
  | 'p2_skill2'
  | 'p2_ult'
  | 'p2_awaken'
  | 'p2_assist'
  | 'p2_tag'
  | 'p2_chase'
  | 'p2_awakened_super'
  | 'p2_desperation'
  | 'p2_finisher'
  | 'p2_kenbunshoku'
  | 'p2_qte_drag'
  | 'p2_qte_timing'
  | 'sys_pause'
  | 'sys_mute'
  | 'sys_record'
  | 'sys_freecam'
  | 'sys_reset_training';

export interface ActionMetaEntry {
  action: InputAction;
  group: InputGroup;
  label: string;
  description?: string;
}

export const ACTION_META: ActionMetaEntry[] = [
  // P1
  { action: 'p1_up', group: 'P1', label: 'Tiến / Đi Lên' },
  { action: 'p1_down', group: 'P1', label: 'Lùi / Đi Xuống' },
  { action: 'p1_left', group: 'P1', label: 'Sang Trái' },
  { action: 'p1_right', group: 'P1', label: 'Sang Phải' },
  { action: 'p1_jump', group: 'P1', label: 'Nhảy / QTE Chọn Nút' },
  { action: 'p1_dash', group: 'P1', label: 'Lướt / Né Nhanh' },
  { action: 'p1_light', group: 'P1', label: 'Đánh Thường (Nhẹ)' },
  { action: 'p1_heavy', group: 'P1', label: 'Đòn Nặng / Phá Giáp' },
  { action: 'p1_guard', group: 'P1', label: 'Phòng Thủ / Đỡ Đòn' },
  { action: 'p1_skill1', group: 'P1', label: 'Tuyệt Kỹ 1 (Haki / Nhiệt)' },
  { action: 'p1_skill2', group: 'P1', label: 'Tuyệt Kỹ 2 (Trọng Kích)' },
  { action: 'p1_ult', group: 'P1', label: 'Chiêu Cuối (Ultimate)' },
  { action: 'p1_awaken', group: 'P1', label: 'Thức Tỉnh Dạng Cao Nhất' },
  { action: 'p1_transform_next', group: 'P1', label: 'Chuyển Dạng Tiếp Theo' },
  { action: 'p1_gear4_toggle', group: 'P1', label: 'Đổi Gear 4 (Bound / Snake)' },
  { action: 'p1_assist', group: 'P1', label: 'Gọi Đồng Đội Hỗ Trợ' },
  { action: 'p1_tag', group: 'P1', label: 'Đổi Người (Tag Out)' },
  { action: 'p1_tag_alt', group: 'P1', label: 'Đổi Người Phụ (Alt)' },
  { action: 'p1_chase', group: 'P1', label: 'Truy Kích Cao Tốc' },
  { action: 'p1_awakened_super', group: 'P1', label: 'Siêu Thức Tỉnh' },
  { action: 'p1_desperation', group: 'P1', label: 'Tuyệt Mệnh (HP thấp)' },
  { action: 'p1_finisher', group: 'P1', label: 'Kết Liễu Điện Ảnh' },
  { action: 'p1_kenbunshoku', group: 'P1', label: 'Haki Quan Sát Né Ulti (QTE)' },
  { action: 'p1_form1', group: 'P1', label: 'Dạng 1 (Cơ Bản)' },
  { action: 'p1_form2', group: 'P1', label: 'Dạng 2' },
  { action: 'p1_form3', group: 'P1', label: 'Dạng 3' },
  { action: 'p1_form4', group: 'P1', label: 'Dạng 4' },
  { action: 'p1_form5', group: 'P1', label: 'Dạng 5 (Tối Thượng)' },

  // P2
  { action: 'p2_up', group: 'P2', label: 'P2 Tiến / Đi Lên' },
  { action: 'p2_down', group: 'P2', label: 'P2 Lùi / Đi Xuống' },
  { action: 'p2_left', group: 'P2', label: 'P2 Sang Trái' },
  { action: 'p2_right', group: 'P2', label: 'P2 Sang Phải' },
  { action: 'p2_jump', group: 'P2', label: 'P2 Nhảy' },
  { action: 'p2_dash', group: 'P2', label: 'P2 Lướt / Né Nhanh' },
  { action: 'p2_light', group: 'P2', label: 'P2 Đánh Thường' },
  { action: 'p2_heavy', group: 'P2', label: 'P2 Đòn Nặng' },
  { action: 'p2_guard', group: 'P2', label: 'P2 Phòng Thủ' },
  { action: 'p2_skill1', group: 'P2', label: 'P2 Tuyệt Kỹ 1' },
  { action: 'p2_skill2', group: 'P2', label: 'P2 Tuyệt Kỹ 2' },
  { action: 'p2_ult', group: 'P2', label: 'P2 Chiêu Cuối' },
  { action: 'p2_awaken', group: 'P2', label: 'P2 Thức Tỉnh' },
  { action: 'p2_assist', group: 'P2', label: 'P2 Gọi Hỗ Trợ' },
  { action: 'p2_tag', group: 'P2', label: 'P2 Đổi Người' },
  { action: 'p2_chase', group: 'P2', label: 'P2 Truy Kích Cao Tốc' },
  { action: 'p2_awakened_super', group: 'P2', label: 'P2 Siêu Thức Tỉnh' },
  { action: 'p2_desperation', group: 'P2', label: 'P2 Tuyệt Mệnh' },
  { action: 'p2_finisher', group: 'P2', label: 'P2 Kết Liễu' },
  { action: 'p2_kenbunshoku', group: 'P2', label: 'P2 Haki Quan Sát / Dạng 1' },
  { action: 'p2_qte_drag', group: 'P2', label: 'P2 QTE Kéo Nút / Dạng 2' },
  { action: 'p2_qte_timing', group: 'P2', label: 'P2 QTE Nhịp Haki / Dạng 3' },

  // SYSTEM
  { action: 'sys_pause', group: 'SYSTEM', label: 'Tạm Dừng / Menu' },
  { action: 'sys_mute', group: 'SYSTEM', label: 'Bật / Tắt Âm Thanh' },
  { action: 'sys_record', group: 'SYSTEM', label: 'Quay Clip Trận Đấu' },
  { action: 'sys_freecam', group: 'SYSTEM', label: 'Camera Tự Do (Free Cam)' },
  { action: 'sys_reset_training', group: 'SYSTEM', label: 'Đặt Lại Phòng Tập' },
];

export interface GameSettings {
  version: 1;
  bindings: Record<InputAction, string>;
  audio: {
    master: number;
    sfx: number;
    music: number;
    ui: number;
    muted: boolean;
  };
  graphics: {
    quality: GraphicsQuality;
    brightness: number;
    bloom: number;
    cameraShake: number;
    screenFlashes: boolean;
    showFps: boolean;
  };
  gameplay: {
    damageNumbers: boolean;
    sakugaCutscenes: boolean;
    kenbunshokuPrompt: boolean;
    skillDockCaptions: boolean;
  };
}

export const DEFAULT_SETTINGS: GameSettings = {
  version: 1,
  bindings: {
    p1_up: 'KeyW',
    p1_down: 'KeyS',
    p1_left: 'KeyA',
    p1_right: 'KeyD',
    p1_jump: 'Space',
    p1_dash: 'ShiftLeft',
    p1_light: 'KeyJ',
    p1_heavy: 'KeyL',
    p1_guard: 'KeyK',
    p1_skill1: 'KeyU',
    p1_skill2: 'KeyI',
    p1_ult: 'KeyO',
    p1_awaken: 'KeyE',
    p1_transform_next: 'KeyT',
    p1_gear4_toggle: 'KeyR',
    p1_assist: 'KeyC',
    p1_tag: 'KeyV',
    p1_tag_alt: 'KeyQ',
    p1_chase: 'KeyG',
    p1_awakened_super: 'KeyY',
    p1_desperation: 'KeyP',
    p1_finisher: 'KeyF',
    p1_kenbunshoku: 'KeyX',
    p1_form1: 'Digit1',
    p1_form2: 'Digit2',
    p1_form3: 'Digit3',
    p1_form4: 'Digit4',
    p1_form5: 'Digit5',
    p2_up: 'ArrowUp',
    p2_down: 'ArrowDown',
    p2_left: 'ArrowLeft',
    p2_right: 'ArrowRight',
    p2_jump: 'Numpad0',
    p2_dash: 'ShiftRight',
    p2_light: 'Numpad1',
    p2_heavy: 'Numpad3',
    p2_guard: 'Numpad2',
    p2_skill1: 'Numpad4',
    p2_skill2: 'Numpad5',
    p2_ult: 'Numpad6',
    p2_awaken: 'NumpadEnter',
    p2_assist: 'Slash',
    p2_tag: 'Backslash',
    p2_chase: 'ControlRight',
    p2_awakened_super: 'BracketLeft',
    p2_desperation: 'BracketRight',
    p2_finisher: 'NumpadDecimal',
    p2_kenbunshoku: 'Numpad7',
    p2_qte_drag: 'Numpad8',
    p2_qte_timing: 'Numpad9',
    sys_pause: 'Escape',
    sys_mute: 'KeyM',
    sys_record: 'F9',
    sys_freecam: 'KeyB',
    sys_reset_training: 'Backspace',
  },
  audio: {
    master: 0.85,
    sfx: 0.9,
    music: 0.75,
    ui: 0.8,
    muted: false,
  },
  graphics: {
    quality: 'high',
    brightness: 0.84,
    bloom: 0.30,
    cameraShake: 1.0,
    screenFlashes: true,
    showFps: false,
  },
  gameplay: {
    damageNumbers: true,
    sakugaCutscenes: true,
    kenbunshokuPrompt: true,
    skillDockCaptions: true,
  },
};

const STORAGE_KEY = 'gld3d_settings_v1';

function cloneSettings(s: GameSettings): GameSettings {
  return {
    version: 1,
    bindings: { ...s.bindings },
    audio: { ...s.audio },
    graphics: { ...s.graphics },
    gameplay: { ...s.gameplay },
  };
}

function clamp(v: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

export function sanitizeSettings(raw: Partial<GameSettings> | null | undefined): GameSettings {
  const base = cloneSettings(DEFAULT_SETTINGS);
  if (!raw || typeof raw !== 'object') return base;

  if (raw.bindings && typeof raw.bindings === 'object') {
    for (const action of Object.keys(base.bindings) as InputAction[]) {
      const val = raw.bindings[action];
      if (typeof val === 'string' && val.length > 0) {
        base.bindings[action] = val;
      }
    }
  }
  if (raw.audio && typeof raw.audio === 'object') {
    base.audio.master = clamp(raw.audio.master, 0, 1, base.audio.master);
    base.audio.sfx = clamp(raw.audio.sfx, 0, 1, base.audio.sfx);
    base.audio.music = clamp(raw.audio.music, 0, 1, base.audio.music);
    base.audio.ui = clamp(raw.audio.ui, 0, 1, base.audio.ui);
    if (typeof raw.audio.muted === 'boolean') base.audio.muted = raw.audio.muted;
  }
  if (raw.graphics && typeof raw.graphics === 'object') {
    if (
      raw.graphics.quality === 'low' ||
      raw.graphics.quality === 'medium' ||
      raw.graphics.quality === 'high'
    ) {
      base.graphics.quality = raw.graphics.quality;
    }
    base.graphics.brightness = clamp(raw.graphics.brightness, 0.5, 1.3, base.graphics.brightness);
    base.graphics.bloom = clamp(raw.graphics.bloom, 0, 0.8, base.graphics.bloom);
    base.graphics.cameraShake = clamp(raw.graphics.cameraShake, 0, 1.5, base.graphics.cameraShake);
    if (typeof raw.graphics.screenFlashes === 'boolean') {
      base.graphics.screenFlashes = raw.graphics.screenFlashes;
    }
    if (typeof raw.graphics.showFps === 'boolean') {
      base.graphics.showFps = raw.graphics.showFps;
    }
  }
  if (raw.gameplay && typeof raw.gameplay === 'object') {
    if (typeof raw.gameplay.damageNumbers === 'boolean') {
      base.gameplay.damageNumbers = raw.gameplay.damageNumbers;
    }
    if (typeof raw.gameplay.sakugaCutscenes === 'boolean') {
      base.gameplay.sakugaCutscenes = raw.gameplay.sakugaCutscenes;
    }
    if (typeof raw.gameplay.kenbunshokuPrompt === 'boolean') {
      base.gameplay.kenbunshokuPrompt = raw.gameplay.kenbunshokuPrompt;
    }
    if (typeof raw.gameplay.skillDockCaptions === 'boolean') {
      base.gameplay.skillDockCaptions = raw.gameplay.skillDockCaptions;
    }
  }
  return base;
}

export function loadSettings(): GameSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return cloneSettings(DEFAULT_SETTINGS);
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneSettings(DEFAULT_SETTINGS);
    return sanitizeSettings(JSON.parse(raw) as Partial<GameSettings>);
  } catch {
    return cloneSettings(DEFAULT_SETTINGS);
  }
}

let currentSettings: GameSettings = loadSettings();
const listeners = new Set<(s: GameSettings) => void>();
let keyCaptureActive = false;

export function isKeyCaptureActive(): boolean {
  return keyCaptureActive;
}

export function setKeyCaptureActive(active: boolean): void {
  keyCaptureActive = active;
}

export function getSettings(): GameSettings {
  return currentSettings;
}

export function saveSettings(next: GameSettings): GameSettings {
  const sanitized = sanitizeSettings(next);
  currentSettings = sanitized;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
  for (const cb of listeners) {
    cb(sanitized);
  }
  return sanitized;
}

export type SettingsPatch = {
  bindings?: Partial<Record<InputAction, string>>;
  audio?: Partial<GameSettings['audio']>;
  graphics?: Partial<GameSettings['graphics']>;
  gameplay?: Partial<GameSettings['gameplay']>;
};

export function updateSettings(patch: SettingsPatch): GameSettings {
  const next: GameSettings = {
    version: 1,
    bindings: patch.bindings
      ? { ...currentSettings.bindings, ...patch.bindings }
      : { ...currentSettings.bindings },
    audio: patch.audio ? { ...currentSettings.audio, ...patch.audio } : { ...currentSettings.audio },
    graphics: patch.graphics
      ? { ...currentSettings.graphics, ...patch.graphics }
      : { ...currentSettings.graphics },
    gameplay: patch.gameplay
      ? { ...currentSettings.gameplay, ...patch.gameplay }
      : { ...currentSettings.gameplay },
  };
  return saveSettings(next);
}

export function resetGroupBindings(group: InputGroup): GameSettings {
  const patched: Partial<Record<InputAction, string>> = {};
  const usedByOtherGroups = new Map<string, InputAction>();
  for (const entry of ACTION_META) {
    if (entry.group !== group) {
      usedByOtherGroups.set(currentSettings.bindings[entry.action], entry.action);
    }
  }
  const nextBindings = { ...currentSettings.bindings };
  for (const entry of ACTION_META) {
    if (entry.group === group) {
      const defKey = DEFAULT_SETTINGS.bindings[entry.action];
      const conflictAction = usedByOtherGroups.get(defKey);
      if (conflictAction) {
        // Restore swapped conflict key cleanly back to its old key or default
        nextBindings[conflictAction] = currentSettings.bindings[entry.action];
      }
      nextBindings[entry.action] = defKey;
      patched[entry.action] = defKey;
    }
  }
  return saveSettings({ ...currentSettings, bindings: nextBindings });
}

export function subscribeSettings(cb: (s: GameSettings) => void): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

export function useGameSettings(): GameSettings {
  const [state, setState] = useState<GameSettings>(() => getSettings());
  useEffect(() => {
    setState(getSettings());
    return subscribeSettings((s) => setState(s));
  }, []);
  return state;
}

export interface BindKeyResult {
  settings: GameSettings;
  swappedWith?: ActionMetaEntry;
}

export function bindKey(
  settings: GameSettings,
  action: InputAction,
  newCode: string,
): BindKeyResult {
  const next = cloneSettings(settings);
  const oldCode = next.bindings[action];
  if (oldCode === newCode) {
    return { settings: next };
  }

  let swappedWith: ActionMetaEntry | undefined;
  for (const entry of ACTION_META) {
    if (entry.action !== action && next.bindings[entry.action] === newCode) {
      next.bindings[entry.action] = oldCode;
      swappedWith = entry;
      break;
    }
  }
  next.bindings[action] = newCode;
  return { settings: next, swappedWith };
}

export class KeyRemapper {
  private codeToCanonical = new Map<string, string>();
  private boundDefaults = new Set<string>();

  constructor(bindings: Record<InputAction, string> = DEFAULT_SETTINGS.bindings) {
    this.updateBindings(bindings);
  }

  updateBindings(bindings: Record<InputAction, string>): void {
    this.codeToCanonical.clear();
    this.boundDefaults.clear();
    for (const action of Object.keys(DEFAULT_SETTINGS.bindings) as InputAction[]) {
      const defCode = DEFAULT_SETTINGS.bindings[action];
      const userCode = bindings[action] || defCode;
      this.boundDefaults.add(defCode);
      this.codeToCanonical.set(userCode, defCode);
    }
  }

  /**
   * Translates a user-pressed KeyboardEvent.code into the canonical engine key code.
   * Returns null when a key is an old default that has been moved elsewhere and left unbound.
   */
  toCanonical(userCode: string): string | null {
    const mapped = this.codeToCanonical.get(userCode);
    if (mapped) return mapped;
    if (this.boundDefaults.has(userCode)) {
      return null;
    }
    return userCode;
  }
}

const SPECIAL_KEY_LABELS: Record<string, string> = {
  Space: 'SPACE',
  ShiftLeft: 'L-SHIFT',
  ShiftRight: 'R-SHIFT',
  ControlLeft: 'L-CTRL',
  ControlRight: 'R-CTRL',
  AltLeft: 'L-ALT',
  AltRight: 'R-ALT',
  Escape: 'ESC',
  Backspace: 'BACK',
  Enter: 'ENTER',
  NumpadEnter: 'NUM ENT',
  NumpadDecimal: 'NUM .',
  NumpadDivide: 'NUM /',
  NumpadMultiply: 'NUM *',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Slash: '/',
  Backslash: '\\',
  BracketLeft: '[',
  BracketRight: ']',
  Comma: ',',
  Period: '.',
  Semicolon: ';',
  Quote: "'",
  Minus: '-',
  Equal: '=',
  Backquote: '`',
  Tab: 'TAB',
};

export function formatKeyCode(code: string): string {
  if (!code) return '?';
  if (SPECIAL_KEY_LABELS[code]) return SPECIAL_KEY_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
  return code.toUpperCase();
}
