import type { FighterId } from './economyCatalog';

/**
 * Per-hero MOBA kit layer: Q/E mobility and a basic-attack "trait" passive with its own gauge.
 * Inspired by common MOBA archetypes (wall-hop dashes, untargetable dashes, Nth-hit procs,
 * spellblade, fury, marks...) but tuned and themed for the One Piece cast.
 *
 * Server-authoritative: damage, CC, shields, heals and untargetable windows are resolved in
 * mobaSimulation. The client only plays the movement and draws the gauge.
 */

// ───────────────────────────── Q / E mobility ─────────────────────────────
/**
 * dash    – ground dash toward the aim, stopped by walls
 * vault   – arcing hop over terrain: clears jungle walls
 * phase   – untargetable dash (immune to damage while it lasts)
 * retreat – hop backwards away from the aim
 * blink   – near-instant flash that also clears walls
 */
export type KitMoveKind = 'dash' | 'vault' | 'phase' | 'retreat' | 'blink';
/** Which key combo of the band carries the move: plain key, W+key or S+key. */
export type SkillVariant = 'N' | 'W' | 'S';
export interface KitMove {
  kind: KitMoveKind;
  dist: number;
  via?: SkillVariant;
  /** Opens a chain on the key: every combo (Q, W+Q, S+Q) carries it, towards the mouse, each time the chain is armed. */
  hunt?: boolean;
}
export interface KitMoveProfile { durationSec: number; arcHeightM: number; passesWalls: boolean; untargetableMs: number }

export const KIT_MOVE_PROFILE: Record<KitMoveKind, KitMoveProfile> = {
  dash: { durationSec: 0.3, arcHeightM: 0, passesWalls: false, untargetableMs: 0 },
  vault: { durationSec: 0.46, arcHeightM: 2.3, passesWalls: true, untargetableMs: 0 },
  phase: { durationSec: 0.36, arcHeightM: 0, passesWalls: false, untargetableMs: 520 },
  retreat: { durationSec: 0.28, arcHeightM: 0.7, passesWalls: false, untargetableMs: 0 },
  blink: { durationSec: 0.2, arcHeightM: 2.2, passesWalls: true, untargetableMs: 0 },
};

/** Height profile: fast rise, long hold, fast landing, so walls next to the start are cleared too. */
export function kitArcY(kind: KitMoveKind, t01: number): number {
  const h = KIT_MOVE_PROFILE[kind].arcHeightM;
  if (h <= 0) return 0;
  const t = Math.max(0, Math.min(1, t01));
  const edge = 0.15;
  if (t < edge) return h * Math.sin((t / edge) * Math.PI * 0.5);
  if (t > 1 - edge) return h * Math.sin(((1 - t) / edge) * Math.PI * 0.5);
  return h;
}

const mk = (kind: KitMoveKind) => (dist: number, via?: SkillVariant): KitMove => (via ? { kind, dist, via } : { kind, dist });
const d = mk('dash');
const v = mk('vault');
const p = mk('phase');
const r = mk('retreat');
const b = mk('blink');
/** The first move of a chain: with every combo of the key, towards the mouse. */
const h = (m: KitMove): KitMove => ({ ...m, hunt: true });

export const HERO_KIT_MOVES: Record<FighterId, { q?: KitMove; e?: KitMove }> = {
  luffy: { q: h(d(7)) },
  luffy_post_ts: { q: h(v(8)), e: d(5) },
  zoro: { q: p(7, 'N'), e: h(v(6, 'S')) },
  zoro_pre_ts: { q: h(d(7)), e: r(5) },
  sanji: { q: h(v(8)), e: p(6, 'N') },
  sanji_pre_ts: { q: d(7), e: h(v(6)) },
  nami_pre_ts: { e: h(r(5)) },
  nami_storm: { e: b(6) },
  usopp_sogeking: { e: r(6) },
  usopp_snipe: { q: r(5) },
  chopper_pre_ts: { q: h(v(6)) },
  chopper_monster: { q: d(6) },
  robin_pre_ts: { e: r(5) },
  robin_bloom: { e: h(b(6)) },
  franky_pre_ts: { q: d(6) },
  franky_cyborg: { e: d(7) },
  brook_pre_ts: { q: h(p(7)), e: d(5) },
  brook_soul: { q: d(6, 'N'), e: h(p(7, 'S')) },
  jinbe_tide: { q: d(6) },
  boa_empress: { q: b(6, 'N'), e: v(6) },
  smoker_white: { e: p(7) },
  law_surgeon: { q: h(b(8, 'N')), e: r(5) },
  ace_flame: { q: r(5), e: v(7) },
  enel_god: { q: h(b(9, 'N')) },
  magellan_venom: { q: d(5) },
  marco_phoenix: { q: h(v(9, 'N')) },
  doflamingo_string: { q: v(8, 'S'), e: r(5) },
  kizaru_light: { q: h(b(9, 'N')), e: r(5) },
  akainu_magma: { e: v(6) },
  aokiji_frost: { q: d(7) },
  katakuri_mochi: { q: d(7, 'S'), e: h(p(5, 'N')) },
  fujitora_gravity: { e: v(7) },
  kaido: { q: h(d(7)), e: v(8) },
  bigmom_soul: { q: d(7) },
  lucci_cp0: { q: h(p(7, 'N')), e: h(v(8, 'N')) },
  loki_elbaf: { q: v(8), e: d(5) },
  sengoku_buddha: { q: v(7) },
  shanks_crimson: { q: h(d(8)), e: p(6, 'S') },
  garp_fist: { q: d(7), e: v(7) },
  whitebeard_quake: { e: v(7) },
  blackbeard_dark: { e: d(5) },
  rayleigh_dark: { q: h(b(7, 'S')), e: p(6) },
  roger_king: { q: v(8, 'N'), e: d(6, 'S') },
};

export type SkillBand = 'Q' | 'E';
export function skillBand(slot?: string): SkillBand | null {
  if (!slot) return null;
  if (/^(link_)?(U_neutral|[WS]_U|skill_U)$/.test(slot)) return 'Q';
  if (/^(link_)?(I_neutral|[WS]_I|skill_I)$/.test(slot)) return 'E';
  return null;
}
/** Combo of a slot: plain, W+ or S+. Bots and generic packets ('skill_U') match any ('*'). */
export function slotVariant(slot?: string): SkillVariant | '*' | null {
  if (!slot) return null;
  const s = slot.replace(/^(link_|skill_|phase_)/, '');
  if (s === 'U_neutral' || s === 'I_neutral') return 'N';
  if (s === 'W_U' || s === 'W_I') return 'W';
  if (s === 'S_U' || s === 'S_I') return 'S';
  if (s === 'U' || s === 'I') return '*';
  return null;
}
/** Default combo for a move: backsteps on S+key, the rest on W+key, unless the kit says otherwise. */
export const kitVia = (m: KitMove): SkillVariant => m.via ?? (m.kind === 'retreat' ? 'S' : 'W');
/** The kit move of the band; only `slot`'s own combo carries it (Q, W+Q and S+Q differ). */
export function kitMoveFor(id: string, slot?: string): KitMove | undefined {
  const band = skillBand(slot);
  const kit = HERO_KIT_MOVES[id as FighterId];
  if (!band || !kit) return undefined;
  const m = band === 'Q' ? kit.q : kit.e;
  const variant = slotVariant(slot);
  if (!m || !variant) return undefined;
  return variant === '*' || m.hunt || variant === kitVia(m) ? m : undefined;
}
export const variantKeyLabel = (band: SkillBand, v: SkillVariant) => (v === 'N' ? '' : v + '+') + band;

const MOVE_LABEL: Record<KitMoveKind, [string, string]> = {
  dash: ['Lướt', 'Dash'],
  vault: ['Lướt vượt tường', 'Wall hop'],
  phase: ['Lướt không thể bị chọn', 'Untargetable dash'],
  retreat: ['Lùi né', 'Backstep'],
  blink: ['Dịch chuyển xuyên tường', 'Blink through walls'],
};
export function kitMoveLabel(m: KitMove, en: boolean) {
  return MOVE_LABEL[m.kind][en ? 1 : 0] + ' ' + m.dist + ' m';
}
export const kitMoveIcon: Record<KitMoveKind, string> = { dash: '➤', vault: '⤴', phase: '👻', retreat: '↩', blink: '✦' };

// ───────────────────────────── Basic-attack trait ─────────────────────────────
export type TraitKind =
  | 'nth' | 'spellblade' | 'fury' | 'mark' | 'momentum'
  | 'bloodlust' | 'overload' | 'focus' | 'bulwark' | 'tide';
type TraitCc = 'airborne' | 'stun' | 'slow' | 'root' | 'knockback';
export interface TraitSpec {
  kind: TraitKind;
  vi: string;
  en: string;
  /** stack target: hits for nth/mark/overload/tide, max stacks for focus */
  n: number;
  /** strength: % target max HP (nth/mark/momentum/overload), % bonus damage (spellblade/fury/bloodlust/focus), % max HP (bulwark/tide) */
  pct: number;
  cc?: TraitCc;
  color: string;
}
const t = (kind: TraitKind, vi: string, en: string, n: number, pct: number, color: string, cc?: TraitCc): TraitSpec =>
  ({ kind, vi, en, n, pct, color, ...(cc ? { cc } : {}) });

export const HERO_TRAITS: Record<FighterId, TraitSpec> = {
  luffy: t('nth', 'Dây Cao Su Bật Ngược', 'Rubber Snapback', 4, 4, '#ff7740', 'knockback'),
  luffy_post_ts: t('momentum', 'Nhịp Trống Giải Phóng', 'Liberation Drum', 100, 6, '#ff2948', 'airborne'),
  zoro: t('mark', 'Tam Kiếm Đoạn Mạch', 'Threefold Sever', 3, 9, '#4cff98'),
  zoro_pre_ts: t('focus', 'Kiếm Ý Dồn Nén', 'Honed Edge', 5, 5, '#78e2ff'),
  sanji: t('momentum', 'Hỏa Cước Gia Tốc', 'Blazing Stride', 100, 7, '#36bbff', 'slow'),
  sanji_pre_ts: t('nth', 'Cước Thứ Ba', 'Third Kick', 3, 4, '#ff7430', 'airborne'),
  nami_pre_ts: t('overload', 'Tích Điện Clima', 'Clima Charge', 3, 6, '#64ccff', 'stun'),
  nami_storm: t('overload', 'Mây Sét Zeus', 'Zeus Cloud', 3, 7, '#ffce28', 'stun'),
  usopp_sogeking: t('focus', 'Tâm Ngắm Bắn Tỉa', 'Sniper Focus', 5, 5, '#ffaf3e'),
  usopp_snipe: t('nth', 'Đạn Pop Green Thứ Tư', 'Fourth Pop Green', 4, 5, '#84ed54', 'root'),
  chopper_pre_ts: t('tide', 'Thuốc Rumble', 'Rumble Remedy', 4, 6, '#ff819c'),
  chopper_monster: t('fury', 'Cuồng Hóa Quái Vật', 'Monster Rampage', 100, 22, '#ffb956'),
  robin_pre_ts: t('mark', 'Hoa Khóa Khớp', 'Clutch Bloom', 3, 7, '#f689d9'),
  robin_bloom: t('tide', 'Vườn Hoa Hồi Sinh', 'Reviving Garden', 4, 7, '#cd51ff'),
  franky_pre_ts: t('bulwark', 'Vỏ Thép Cola', 'Cola Plating', 100, 9, '#49ddff'),
  franky_cyborg: t('spellblade', 'Nạp Cola Siêu Cấp', 'Super Cola Charge', 1, 55, '#ff5338'),
  brook_pre_ts: t('spellblade', 'Khúc Dạo Kiếm Lạnh', 'Frost Overture', 1, 45, '#73efff'),
  brook_soul: t('mark', 'Ấn Linh Hồn', 'Soul Brand', 3, 8, '#92a4ff'),
  jinbe_tide: t('bulwark', 'Triều Che Chắn', 'Sheltering Tide', 100, 10, '#2fbaff'),
  boa_empress: t('nth', 'Nụ Hôn Hóa Đá', 'Petrifying Kiss', 4, 4, '#ff3a92', 'stun'),
  smoker_white: t('focus', 'Khói Siết Chặt', 'Tightening Smoke', 5, 5, '#abc9e4'),
  law_surgeon: t('spellblade', 'Dao Mổ Room', 'Room Scalpel', 1, 50, '#26e9ef'),
  ace_flame: t('fury', 'Hỏa Quyền Bùng Cháy', 'Fire Fist Blaze', 100, 22, '#ff580e'),
  enel_god: t('overload', 'Phán Quyết Lôi Thần', 'Thunder Verdict', 3, 8, '#3fabff', 'stun'),
  magellan_venom: t('mark', 'Độc Tố Ngấm Sâu', 'Seeping Venom', 3, 8, '#cc45ff'),
  marco_phoenix: t('tide', 'Lửa Xanh Tái Sinh', 'Blue Flame Rebirth', 3, 6, '#09dbff'),
  doflamingo_string: t('mark', 'Tơ Điều Khiển', 'Puppet Strings', 3, 9, '#ff73b5'),
  kizaru_light: t('focus', 'Tia Sáng Hội Tụ', 'Converging Light', 5, 6, '#ffdd44'),
  akainu_magma: t('overload', 'Dung Nham Phun Trào', 'Magma Eruption', 3, 8, '#ff4022', 'knockback'),
  aokiji_frost: t('nth', 'Băng Giá Thứ Ba', 'Third Frost', 3, 4, '#55eaff', 'root'),
  katakuri_mochi: t('spellblade', 'Mochi Thấu Thị', 'Foresight Mochi', 1, 50, '#ff4280'),
  fujitora_gravity: t('overload', 'Trọng Lực Dồn Nén', 'Compressed Gravity', 3, 7, '#b777ff', 'root'),
  kaido: t('fury', 'Long Nộ Bất Tử', 'Undying Dragon Rage', 100, 25, '#be5aff'),
  bigmom_soul: t('bloodlust', 'Cơn Đói Linh Hồn', 'Soul Hunger', 1, 35, '#ff49b0'),
  lucci_cp0: t('momentum', 'Báo Săn Soru', 'Soru Predator', 100, 7, '#ff9c22', 'stun'),
  loki_elbaf: t('fury', 'Thịnh Nộ Elbaf', 'Elbaf Wrath', 100, 24, '#9b54ff'),
  sengoku_buddha: t('bulwark', 'Kim Thân Phật Tổ', 'Golden Buddha Body', 100, 10, '#ffd23d'),
  shanks_crimson: t('spellblade', 'Kiếm Bá Vương', 'Conqueror Edge', 1, 55, '#ff1a42'),
  garp_fist: t('nth', 'Thiết Quyền Thứ Tư', 'Fourth Iron Fist', 4, 5, '#529aff', 'stun'),
  whitebeard_quake: t('bloodlust', 'Ý Chí Tứ Hoàng', 'Emperor Will', 1, 32, '#63fdff'),
  blackbeard_dark: t('mark', 'Hố Đen Nuốt Chửng', 'Devouring Void', 3, 9, '#9345e7'),
  rayleigh_dark: t('focus', 'Minh Vương Tĩnh Lặng', 'Dark King Poise', 5, 6, '#86f8ff'),
  roger_king: t('bloodlust', 'Ý Chí Vua Hải Tặc', 'Pirate King Will', 1, 30, '#ff335f'),
};

const TRAIT_ICON: Record<TraitKind, string> = {
  nth: '✊', spellblade: '⚡', fury: '🔥', mark: '✖', momentum: '💨',
  bloodlust: '🩸', overload: '🌀', focus: '🎯', bulwark: '🛡️', tide: '💚',
};
export const traitIcon = (k: TraitKind) => TRAIT_ICON[k];

export function traitGuide(id: FighterId, en: boolean): string {
  const s = HERO_TRAITS[id];
  if (!s) return '';
  const cc = s.cc ? (en ? { airborne: ' and knocks airborne', stun: ' and stuns 0.6s', slow: ' and slows 40%', root: ' and roots 0.7s', knockback: ' and knocks back' }
    : { airborne: ' và hất tung', stun: ' và choáng 0,6s', slow: ' và làm chậm 40%', root: ' và trói chân 0,7s', knockback: ' và đẩy lùi' })[s.cc] : '';
  const text: Record<TraitKind, [string, string]> = {
    nth: [`Mỗi đòn đánh thường thứ ${s.n} gây thêm ${s.pct}% máu tối đa của mục tiêu${cc}.`,
      `Every ${s.n}th basic attack deals +${s.pct}% target max HP${cc}.`],
    spellblade: [`Sau khi dùng Q/E, đòn đánh thường kế tiếp trong 4s gây thêm ${s.pct}% sát thương và hồi 4% máu đã mất.`,
      `After a Q/E, your next basic attack within 4s deals +${s.pct}% damage and heals 4% missing HP.`],
    fury: [`Gây hoặc nhận sát thương tích Nộ. Đầy 100 Nộ: Cuồng Nộ 5s, +${s.pct}% sát thương và 15% hút máu.`,
      `Dealing or taking damage builds Fury. At 100: Frenzy for 5s, +${s.pct}% damage and 15% lifesteal.`],
    mark: [`Đòn đánh để lại ấn trên tướng địch (4s). Ấn thứ ${s.n} kích nổ, gây thêm ${s.pct}% máu đã mất.`,
      `Hits brand enemy heroes (4s). The ${s.n}th brand detonates for +${s.pct}% missing HP.`],
    momentum: [`Di chuyển tích Đà (đầy sau 18 m). Đủ Đà, đòn kế tiếp gây thêm ${s.pct}% máu tối đa${cc}.`,
      `Moving builds Momentum (full after 18 m). At full, your next hit deals +${s.pct}% max HP${cc}.`],
    bloodlust: [`Càng mất máu càng mạnh: tối đa +${s.pct}% sát thương. Dưới 40% máu được hút 12% máu.`,
      `Deal up to +${s.pct}% damage as you lose HP. Below 40% HP gain 12% lifesteal.`],
    overload: [`Mỗi lần Q/E thứ ${s.n} trúng địch phóng thích năng lượng, gây thêm ${s.pct}% máu tối đa${cc}.`,
      `Every ${s.n}th Q/E hit releases a burst for +${s.pct}% max HP${cc}.`],
    focus: [`Đánh liên tục cùng một tướng (trong 3s) cộng dồn tối đa ${s.n} tầng, mỗi tầng +${s.pct}% sát thương.`,
      `Hitting the same hero within 3s stacks up to ${s.n} times, each +${s.pct}% damage.`],
    bulwark: [`Không nhận sát thương trong 5s: nhận khiên ${s.pct}% máu tối đa (4s).`,
      `After 5s without taking damage, gain a ${s.pct}% max HP shield (4s).`],
    tide: [`Mỗi đòn thứ ${s.n} hồi ${s.pct}% máu đã mất cho bản thân và đồng đội yếu nhất trong 9 m.`,
      `Every ${s.n}th hit heals you and the weakest ally within 9 m for ${s.pct}% missing HP.`],
  };
  return (en ? s.en : s.vi) + ' · ' + text[s.kind][en ? 1 : 0];
}

// ───────────────────────────── Runtime (server) ─────────────────────────────
export type TraitState = {
  /** generic counter: hits, fury, momentum (0..100), bulwark charge */
  value: number;
  /** focus/mark target */
  target: string | null;
  expires: number;
  /** spellblade armed / fury frenzy / bulwark shield until */
  activeUntil: number;
  lastHurtAt: number;
  lastActAt: number;
  /** next allowed untargetable dash */
  phaseReadyAt: number;
  /** extended dash budget for skill movement packets */
  dashUntil: number;
};
export function createTrait(): TraitState {
  return { value: 0, target: null, expires: 0, activeUntil: 0, lastHurtAt: 0, lastActAt: 0, phaseReadyAt: 0, dashUntil: 0 };
}

export type TraitStrikeInput = {
  basic: boolean;
  skill: boolean;
  targetHero: boolean;
  targetId: string;
  targetHp: number;
  targetMaxHp: number;
  selfHp: number;
  selfMaxHp: number;
};
export type TraitStrikeResult = { bonus: number; mult: number; cc?: TraitCc; healPct: number; allyHealPct: number; lifestealPct: number };

const pctOf = (pct: number, maxHp: number, hero: boolean) =>
  hero ? (maxHp * pct) / 100 : Math.min((maxHp * pct) / 100, 40 + pct * 14);

/** Resolve one confirmed hit. Mutates state; call once per first contact. */
export function traitStrike(id: FighterId, s: TraitState, now: number, hit: TraitStrikeInput): TraitStrikeResult {
  const out: TraitStrikeResult = { bonus: 0, mult: 1, healPct: 0, allyHealPct: 0, lifestealPct: 0 };
  const spec = HERO_TRAITS[id];
  if (!spec) return out;
  s.lastActAt = now;
  switch (spec.kind) {
    case 'nth':
      if (!hit.basic) break;
      s.value = now < s.expires ? s.value + 1 : 1;
      s.expires = now + 5000;
      if (s.value >= spec.n) {
        s.value = 0;
        s.expires = 0;
        out.bonus = pctOf(spec.pct, hit.targetMaxHp, hit.targetHero);
        out.cc = spec.cc;
      }
      break;
    case 'spellblade':
      if (hit.skill) { s.activeUntil = now + 4000; break; }
      if (hit.basic && now < s.activeUntil) {
        s.activeUntil = 0;
        out.mult = 1 + spec.pct / 100;
        out.healPct = 4;
      }
      break;
    case 'fury':
      if (now < s.activeUntil) { out.mult = 1 + spec.pct / 100; out.lifestealPct = 15; break; }
      s.value = Math.min(100, s.value + (hit.skill ? 16 : 11));
      if (s.value >= 100) { s.value = 0; s.activeUntil = now + 5000; }
      break;
    case 'mark':
      if (!hit.targetHero) break;
      if (s.target !== hit.targetId || now >= s.expires) { s.target = hit.targetId; s.value = 0; }
      s.value += 1;
      s.expires = now + 4000;
      if (s.value >= spec.n) {
        s.value = 0;
        s.expires = 0;
        out.bonus = (Math.max(0, hit.targetMaxHp - hit.targetHp) * spec.pct) / 100 + hit.targetMaxHp * 0.02;
      }
      break;
    case 'momentum':
      if (s.value >= 100) {
        s.value = 0;
        out.bonus = pctOf(spec.pct, hit.targetMaxHp, hit.targetHero);
        out.cc = spec.cc;
      }
      break;
    case 'bloodlust': {
      const missing = 1 - Math.max(0, Math.min(1, hit.selfHp / Math.max(1, hit.selfMaxHp)));
      out.mult = 1 + (spec.pct / 100) * missing;
      if (hit.selfHp <= hit.selfMaxHp * 0.4) out.lifestealPct = 12;
      break;
    }
    case 'overload':
      if (!hit.skill) break;
      s.value = now < s.expires ? s.value + 1 : 1;
      s.expires = now + 8000;
      if (s.value >= spec.n) {
        s.value = 0;
        s.expires = 0;
        out.bonus = pctOf(spec.pct, hit.targetMaxHp, hit.targetHero);
        out.cc = spec.cc;
      }
      break;
    case 'focus':
      if (!hit.targetHero) break;
      if (s.target !== hit.targetId || now >= s.expires) { s.target = hit.targetId; s.value = 0; }
      out.mult = 1 + (s.value * spec.pct) / 100;
      s.value = Math.min(spec.n, s.value + 1);
      s.expires = now + 3000;
      break;
    case 'tide':
      s.value = now < s.expires ? s.value + 1 : 1;
      s.expires = now + 6000;
      if (s.value >= spec.n) {
        s.value = 0;
        s.expires = 0;
        out.healPct = spec.pct;
        out.allyHealPct = spec.pct;
      }
      break;
    case 'bulwark':
      break;
  }
  return out;
}

/** The hero took damage from an enemy hero/unit. */
export function traitHurt(id: FighterId, s: TraitState, now: number) {
  const spec = HERO_TRAITS[id];
  if (!spec) return;
  s.lastHurtAt = now;
  if (spec.kind === 'fury' && now >= s.activeUntil) {
    s.value = Math.min(100, s.value + 7);
    s.lastActAt = now;
    if (s.value >= 100) { s.value = 0; s.activeUntil = now + 5000; }
  }
  if (spec.kind === 'bulwark') s.value = 0;
}

export function traitMoved(id: FighterId, s: TraitState, meters: number) {
  if (HERO_TRAITS[id]?.kind !== 'momentum' || !(meters > 0)) return;
  s.value = Math.min(100, s.value + Math.min(meters, 3) * (100 / 18));
}

/** Per-tick upkeep. Returns a shield amount (fraction of max HP) when a bulwark charge completes. */
export function traitTick(id: FighterId, s: TraitState, now: number, dtSec: number): number {
  const spec = HERO_TRAITS[id];
  if (!spec) return 0;
  if (spec.kind === 'fury' && now >= s.activeUntil && now - s.lastActAt > 4000 && s.value > 0) {
    s.value = Math.max(0, s.value - 12 * dtSec);
  }
  if (spec.kind === 'bulwark' && now >= s.activeUntil && now - s.lastHurtAt >= 1000) {
    s.value = Math.min(100, s.value + (100 / 4) * dtSec);
    if (s.value >= 100) {
      s.value = 0;
      s.activeUntil = now + 4000;
      return spec.pct / 100;
    }
  }
  return 0;
}

/** Compact gauge for the HUD: k=kind, v=value, m=max, a=active seconds, h=hero-specific highlight. */
export type TraitView = { k: TraitKind; v: number; m: number; a: number };
export function traitView(id: FighterId, s: TraitState, now: number): TraitView | undefined {
  const spec = HERO_TRAITS[id];
  if (!spec) return;
  const left = (end: number) => (now < end ? Math.ceil((end - now) / 100) / 10 : 0);
  const live = now < s.expires;
  switch (spec.kind) {
    case 'nth': case 'mark': case 'overload': case 'tide':
      return { k: spec.kind, v: live ? s.value : 0, m: spec.n, a: 0 };
    case 'focus':
      return { k: spec.kind, v: live ? s.value : 0, m: spec.n, a: 0 };
    case 'spellblade':
      return { k: spec.kind, v: now < s.activeUntil ? 1 : 0, m: 1, a: left(s.activeUntil) };
    case 'fury': case 'momentum': case 'bulwark':
      return { k: spec.kind, v: Math.round(s.value), m: 100, a: left(s.activeUntil) };
    case 'bloodlust':
      return { k: spec.kind, v: 0, m: spec.pct, a: 0 };
  }
}

/** Server check for an untargetable dash request coming from a movement packet. */
export function canPhase(id: string, slot: string): boolean {
  return kitMoveFor(id, slot)?.kind === 'phase';
}

export function traitCrowdControl(cc?: string): import('./crowdControl').CrowdControlSpec | null {
  switch (cc) {
    case 'airborne': return { kind: 'airborne', durationMs: 520, liftHeightM: 1.7 };
    case 'stun': return { kind: 'stun', durationMs: 600 };
    case 'slow': return { kind: 'slow', durationMs: 1400, slowPct: 0.4 };
    case 'root': return { kind: 'root', durationMs: 700 };
    case 'knockback': return { kind: 'knockback', durationMs: 220, distanceM: 3 };
    default: return null;
  }
}
