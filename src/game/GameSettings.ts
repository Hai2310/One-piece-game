import { mouseSequenceLabel } from '../../shared/mouseCombos';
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
  labelEn: string;
  description?: string;
  descriptionEn?: string;
}

export const ACTION_META: ActionMetaEntry[] = [
  // P1
  { action: 'p1_up', group: 'P1', label: 'Tiến / Đi Lên', labelEn: 'Move Forward / Up' },
  { action: 'p1_down', group: 'P1', label: 'Lùi / Đi Xuống', labelEn: 'Move Back / Down' },
  { action: 'p1_left', group: 'P1', label: 'Sang Trái', labelEn: 'Move Left' },
  { action: 'p1_right', group: 'P1', label: 'Sang Phải', labelEn: 'Move Right' },
  { action: 'p1_jump', group: 'P1', label: 'Nhảy / QTE Chọn Nút', labelEn: 'Jump / QTE Select' },
  { action: 'p1_dash', group: 'P1', label: 'Lướt / Né Nhanh', labelEn: 'Dash / Quick Dodge' },
  { action: 'p1_light', group: 'P1', label: 'Đánh Thường (Nhẹ)', labelEn: 'Light Attack' },
  { action: 'p1_heavy', group: 'P1', label: 'Chiêu C / Đòn Nặng / Phá Giáp', labelEn: 'C Skill / Heavy Attack / Guard Break' },
  { action: 'p1_guard', group: 'P1', label: 'Phòng Thủ / Đỡ Đòn (C)', labelEn: 'Guard / Block (C)' },
  { action: 'p1_skill1', group: 'P1', label: 'Tuyệt Kỹ 1 (Haki / Nhiệt)', labelEn: 'Special 1 (Haki / Heat)' },
  { action: 'p1_skill2', group: 'P1', label: 'Tuyệt Kỹ 2 (Trọng Kích)', labelEn: 'Special 2 (Heavy Strike)' },
  { action: 'p1_ult', group: 'P1', label: 'Chiêu Cuối (Ultimate)', labelEn: 'Ultimate Finisher' },
  { action: 'p1_awaken', group: 'P1', label: 'Thức Tỉnh Dạng Cao Nhất', labelEn: 'Awaken Highest Form' },
  { action: 'p1_transform_next', group: 'P1', label: 'Chuyển Dạng Tiếp Theo', labelEn: 'Next Form / Team Ult' },
  { action: 'p1_gear4_toggle', group: 'P1', label: 'Luffy Gear 4 Snakeman', labelEn: 'Luffy Gear 4 Snakeman' },
  { action: 'p1_assist', group: 'P1', label: 'Gọi Đồng Đội Hỗ Trợ', labelEn: 'Call Assist Partner' },
  {
    action: 'p1_tag',
    group: 'P1',
    label: 'Đổi Đồng Đội 1 (Partner 1)',
    labelEn: 'Switch Partner 1',
    description: 'Chuyển sang đồng đội dự bị 1 trong trận 3 tướng (mặc định V)',
    descriptionEn: 'Switch to reserve partner 1 in 3-hero matches (default V)',
  },
  {
    action: 'p1_tag_alt',
    group: 'P1',
    label: 'Đổi Đồng Đội 2 (Partner 2)',
    labelEn: 'Switch Partner 2',
    description: 'Chuyển nhanh sang đồng đội dự bị 2 trong trận 3 tướng (mặc định O)',
    descriptionEn: 'Quick-switch to reserve partner 2 in 3-hero matches (default O)',
  },
  { action: 'p1_chase', group: 'P1', label: 'Truy Kích Cao Tốc', labelEn: 'High-Speed Chase' },
  { action: 'p1_awakened_super', group: 'P1', label: 'Siêu Thức Tỉnh', labelEn: 'Awakened Super' },
  { action: 'p1_desperation', group: 'P1', label: 'Tuyệt Mệnh (HP thấp)', labelEn: 'Desperation Art (Low HP)' },
  { action: 'p1_finisher', group: 'P1', label: 'Kết Liễu Điện Ảnh', labelEn: 'Cinematic Finisher' },
  { action: 'p1_kenbunshoku', group: 'P1', label: 'Haki Quan Sát Né Ulti (QTE)', labelEn: 'Observation Haki Ult Dodge (QTE)' },
  { action: 'p1_form1', group: 'P1', label: 'Dạng 1 (Cơ Bản)', labelEn: 'Form 1 (Base)' },
  { action: 'p1_form2', group: 'P1', label: 'Dạng 2', labelEn: 'Form 2' },
  { action: 'p1_form3', group: 'P1', label: 'Dạng 3', labelEn: 'Form 3' },
  { action: 'p1_form4', group: 'P1', label: 'Dạng 4', labelEn: 'Form 4' },
  { action: 'p1_form5', group: 'P1', label: 'Dạng 5 (Tối Thượng)', labelEn: 'Form 5 (Supreme)' },

  // P2
  { action: 'p2_up', group: 'P2', label: 'P2 Tiến / Đi Lên', labelEn: 'P2 Move Forward / Up' },
  { action: 'p2_down', group: 'P2', label: 'P2 Lùi / Đi Xuống', labelEn: 'P2 Move Back / Down' },
  { action: 'p2_left', group: 'P2', label: 'P2 Sang Trái', labelEn: 'P2 Move Left' },
  { action: 'p2_right', group: 'P2', label: 'P2 Sang Phải', labelEn: 'P2 Move Right' },
  { action: 'p2_jump', group: 'P2', label: 'P2 Nhảy', labelEn: 'P2 Jump' },
  { action: 'p2_dash', group: 'P2', label: 'P2 Lướt / Né Nhanh', labelEn: 'P2 Dash / Quick Dodge' },
  { action: 'p2_light', group: 'P2', label: 'P2 Đánh Thường', labelEn: 'P2 Light Attack' },
  { action: 'p2_heavy', group: 'P2', label: 'P2 Đòn Nặng', labelEn: 'P2 Heavy Attack' },
  { action: 'p2_guard', group: 'P2', label: 'P2 Phòng Thủ', labelEn: 'P2 Guard / Block' },
  { action: 'p2_skill1', group: 'P2', label: 'P2 Tuyệt Kỹ 1', labelEn: 'P2 Special 1' },
  { action: 'p2_skill2', group: 'P2', label: 'P2 Tuyệt Kỹ 2', labelEn: 'P2 Special 2' },
  { action: 'p2_ult', group: 'P2', label: 'P2 Chiêu Cuối', labelEn: 'P2 Ultimate' },
  { action: 'p2_awaken', group: 'P2', label: 'P2 Thức Tỉnh', labelEn: 'P2 Awaken' },
  { action: 'p2_assist', group: 'P2', label: 'P2 Gọi Hỗ Trợ', labelEn: 'P2 Call Assist' },
  { action: 'p2_tag', group: 'P2', label: 'P2 Đổi Người', labelEn: 'P2 Switch Partner' },
  { action: 'p2_chase', group: 'P2', label: 'P2 Truy Kích Cao Tốc', labelEn: 'P2 High-Speed Chase' },
  { action: 'p2_awakened_super', group: 'P2', label: 'P2 Siêu Thức Tỉnh', labelEn: 'P2 Awakened Super' },
  { action: 'p2_desperation', group: 'P2', label: 'P2 Tuyệt Mệnh', labelEn: 'P2 Desperation Art' },
  { action: 'p2_finisher', group: 'P2', label: 'P2 Kết Liễu', labelEn: 'P2 Cinematic Finisher' },
  { action: 'p2_kenbunshoku', group: 'P2', label: 'P2 Haki Quan Sát / Dạng 1', labelEn: 'P2 Observation Haki / Form 1' },
  { action: 'p2_qte_drag', group: 'P2', label: 'P2 QTE Kéo Nút / Dạng 2', labelEn: 'P2 QTE Drag / Form 2' },
  { action: 'p2_qte_timing', group: 'P2', label: 'P2 QTE Nhịp Haki / Dạng 3', labelEn: 'P2 QTE Haki Timing / Form 3' },

  // SYSTEM
  { action: 'sys_pause', group: 'SYSTEM', label: 'Tạm Dừng / Menu', labelEn: 'Pause / Menu' },
  { action: 'sys_mute', group: 'SYSTEM', label: 'Bật / Tắt Âm Thanh', labelEn: 'Toggle Mute Audio' },
  { action: 'sys_record', group: 'SYSTEM', label: 'Quay Clip Trận Đấu', labelEn: 'Record Match Clip' },
  { action: 'sys_freecam', group: 'SYSTEM', label: 'Camera Tự Do (Free Cam)', labelEn: 'Free Camera' },
  { action: 'sys_reset_training', group: 'SYSTEM', label: 'Đặt Lại Phòng Tập', labelEn: 'Reset Training Lab' },
];

export interface GameSettings {
  version: 1;
  bindings: Record<InputAction, string>;
  audio: {
    master: number;
    voice: number;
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
    mobaCameraFollowHeading: boolean;
    autoFaceEnemyInRange: boolean;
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
    p1_light: 'MouseLeft',
    p1_heavy: 'MouseRight',
    p1_guard: 'KeyC',
    p1_skill1: 'KeyQ',
    p1_skill2: 'KeyE',
    p1_ult: 'KeyR',
    p1_awaken: 'KeyU',
    p1_transform_next: 'KeyT',
    p1_gear4_toggle: 'KeyK',
    p1_assist: 'KeyL',
    p1_tag: 'KeyV',
    p1_tag_alt: 'KeyO',
    p1_chase: 'KeyG',
    p1_awakened_super: 'KeyZ',
    p1_desperation: 'KeyX',
    p1_finisher: 'KeyF',
    p1_kenbunshoku: 'KeyI',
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
    voice: .85,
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
    mobaCameraFollowHeading: false,
    autoFaceEnemyInRange: true,
  },
};

const LEGACY_STORAGE_KEYS = ['gld3d_settings_v2', 'gld3d_settings_v1'];
const STORAGE_KEY = 'gld3d_settings_v4';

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
    // Move the old default pair together so K becomes the Gear 4 toggle without
    // leaving existing users with conflicting Gear 4 and Observation Haki keys.
    if (raw.bindings.p1_gear4_toggle === 'KeyI' && raw.bindings.p1_kenbunshoku === 'KeyK') {
      base.bindings.p1_gear4_toggle = 'KeyK';
      base.bindings.p1_kenbunshoku = 'KeyI';
    }
  }
  if (raw.audio && typeof raw.audio === 'object') {
    base.audio.master = clamp(raw.audio.master, 0, 1, base.audio.master);
    base.audio.voice = clamp(raw.audio.voice,0,1,base.audio.voice);
    base.audio.sfx = clamp(raw.audio.sfx, 0, 1, base.audio.sfx);
    base.audio.music = clamp(raw.audio.music, 0, 1, base.audio.music);
    base.audio.ui = clamp(raw.audio.ui, 0, 1, base.audio.ui);
    if (typeof raw.audio.muted === 'boolean') base.audio.muted = raw.audio.muted;
  }
  if (raw.graphics && typeof raw.graphics === 'object') {
    if (
      raw.graphics.quality === 'low' ||
      raw.graphics.quality === 'medium' ||
      raw.graphics.quality === 'high' ||
      raw.graphics.quality === 'ultra'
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
    if (typeof raw.gameplay.mobaCameraFollowHeading === 'boolean') {
      base.gameplay.mobaCameraFollowHeading = raw.gameplay.mobaCameraFollowHeading;
    }
    if (typeof raw.gameplay.autoFaceEnemyInRange === 'boolean') {
      base.gameplay.autoFaceEnemyInRange = raw.gameplay.autoFaceEnemyInRange;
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
    if (raw) {
      return sanitizeSettings(JSON.parse(raw) as Partial<GameSettings>);
    }
    // Apply the default layout migration once, never on later manual rebinds.
    const previous = window.localStorage.getItem('gld3d_settings_v3');
    if (previous) {
      const migrated = sanitizeSettings(JSON.parse(previous));
      const b = migrated.bindings;
      if ((b.p1_light === 'MouseRight' && b.p1_heavy === 'MouseLeft' && b.p1_guard === 'KeyC') ||
          (b.p1_light === 'MouseLeft' && b.p1_heavy === 'KeyC' && b.p1_guard === 'MouseRight')) {
        b.p1_light = 'MouseLeft';
        b.p1_heavy = 'MouseRight';
        b.p1_guard = 'KeyC';
      }
      try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated)); } catch { /* read-only */ }
      return migrated;
    }
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      const legacyRaw = window.localStorage.getItem(legacyKey);
      if (legacyRaw) {
        const parsed = JSON.parse(legacyRaw) as Partial<GameSettings>;
        // Migrate audio/graphics/gameplay cleanly while applying new default P1 key/mouse bindings
        const migrated = sanitizeSettings({
          ...parsed,
          bindings: DEFAULT_SETTINGS.bindings,
        });
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
        return migrated;
      }
    }
    return cloneSettings(DEFAULT_SETTINGS);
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
  MouseLeft: 'L-CLICK',
  MouseRight: 'R-CLICK',
  MouseMiddle: 'M-CLICK',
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
  if (code.startsWith('Mouse') && code.includes('+')) return mouseSequenceLabel(code);
  if (code.includes('+')) return code.split('+').map((part) => formatKeyCode(part)).join(' + ');
  if (SPECIAL_KEY_LABELS[code]) return SPECIAL_KEY_LABELS[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `NUM ${code.slice(6)}`;
  return code.toUpperCase();
}

/** How a key is named inside a sentence: [Vietnamese, English]. */
const SPOKEN_KEYS: Record<string, readonly [string, string]> = {
  MouseLeft: ['Chuột Trái', 'Left Click'],
  MouseRight: ['Chuột Phải', 'Right Click'],
  MouseMiddle: ['Chuột Giữa', 'Middle Click'],
  ShiftLeft: ['Shift', 'Shift'],
  Space: ['Space', 'Space'],
};

/** The same actions on a phone, named after their buttons. */
const TOUCH_BUTTONS: Record<string, readonly [string, string]> = {
  light: ['nút Đánh', 'Attack'],
  heavy: ['nút Phá Giáp', 'Guard Break'],
  guard: ['nút Khiên', 'Shield'],
  skill1: ['Chiêu 1', 'Skill 1'],
  skill2: ['Chiêu 2', 'Skill 2'],
  ult: ['Chiêu Cuối', 'Ultimate'],
  awaken: ['Biến Hình', 'Transform'],
  awakened_super: ['Siêu Thức Tỉnh', 'Awakened Super'],
  desperation: ['Tuyệt Mệnh', 'Desperation'],
  finisher: ['Kết Liễu', 'Finisher'],
  dash: ['Lướt', 'Dash'],
  jump: ['Nhảy', 'Jump'],
  assist: ['Hỗ Trợ', 'Assist'],
  tag: ['Đổi Tướng 1', 'Swap 1'],
  tag_alt: ['Đổi Tướng 2', 'Swap 2'],
  kenbunshoku: ['nút Thấu Thị', 'Future Sight'],
};

/** How to move, hit and cast on a phone: two lines for the newcomer guides. */
export const TOUCH_CONTROLS = {
  vi: [
    '🕹️ Kéo cần bên trái để di chuyển · Giữ nút lớn để đánh liên tục',
    '🛡️ Chạm nút chiêu để tung ngay, giữ rồi kéo để ngắm · Nút khiên để đỡ đòn',
  ],
  en: [
    '🕹️ Drag the left stick to move · Hold the big button to keep attacking',
    '🛡️ Tap a skill to cast at once, hold and drag to aim · Shield button to guard',
  ],
} as const;

export function isTouchScreen(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
}

/**
 * Help texts name actions, as in "[{ult}]" or "[{light}]". The reader sees the keys
 * they really use, or the button's name on a phone (`touch` false: always the keys).
 */
export function fillKeys(
  text: string,
  en: boolean,
  b = getSettings().bindings,
  touch = isTouchScreen()
): string {
  return text.replace(/\{(\w+)\}/g, (mark, action: string) => {
    if (touch && TOUCH_BUTTONS[action]) return TOUCH_BUTTONS[action][en ? 1 : 0];
    const code = b[`p1_${action}` as InputAction];
    return code ? SPOKEN_KEYS[code]?.[en ? 1 : 0] ?? formatKeyCode(code) : mark;
  });
}

/** Combat data uses the original action tokens. Display the actual equipped controls. */
export function comboSteps(keys: readonly string[], en: boolean, b = getSettings().bindings) {
  const actions: Record<string,string> = {J:b.p1_light, L:b.p1_heavy, K:b.p1_guard,
    U:b.p1_skill1, I:b.p1_skill2, O:b.p1_ult, W:b.p1_up, S:b.p1_down};
  const steps: string[] = [];
  for (let i = 0; i < keys.length;) {
    const token = keys[i];
    const label = token.split('+').map(k => {
      const code = actions[k] ?? k;
      return code === 'MouseLeft' ? (en ? 'LMB' : 'Trái') : code === 'MouseRight'
        ? (en ? 'RMB' : 'Phải') : formatKeyCode(code);
    }).join('+');
    let n = 1;
    while (keys[i+n] === token) n++;
    steps.push(label + (n > 1 ? '×' + n : ''));
    i += n;
  }
  return steps;
}
