/**
 * Empowered basic attacks after Q/E ("đòn cường hóa").
 *
 * Only some skills grant one: each hero gets at most what fits the character
 * (Q only, E only, both, or none). After the skill is cast (`on: 'cast'`) or
 * after it connects (`on: 'hit'`), the next left/right click within the window
 * becomes the hero's own follow-up strike. Inspired by MOBA follow-up patterns
 * (long-reach slash after a dash, area slash after an untargetable step),
 * expressed in original One Piece flavoured moves.
 *
 * Heroes with a `recast` play a whole chain on one key instead: the skill itself, then the same key
 * again for each further step (dash, dash, snap back; plant, set off; brace, answer; …).
 *
 * The server owns charges, window, damage base and crowd control; the client
 * only predicts the window and draws the strike.
 */
import type { FighterId } from './economyCatalog.ts';
import type { CrowdControlSpec } from './crowdControl.ts';
import { skillBand, slotVariant, variantKeyLabel, type SkillVariant } from './heroKits.ts';

export type FollowBand = 'Q' | 'E' | 'R';
export type FollowKind =
  | 'reach'   // long, narrow forward slash (longer than a basic attack)
  | 'cleave'  // wide frontal arc
  | 'wave'    // flying slash / shockwave travelling forward
  | 'pierce'  // very long thin thrust or beam
  | 'nova'    // ring around the hero
  | 'spin'    // several hits around the hero
  | 'burst'   // explosion at the aimed point
  | 'slam'    // leap to the aimed point and crash down
  | 'shadow'  // appear behind the nearest enemy and strike
  | 'chain'   // jumps between up to three nearby enemies
  | 'dash'    // dash through along the aim, cutting everything on the way
  | 'return'  // snap back to where the chain began, through everybody on the way
  | 'field'   // area that stays and hits again and again
  | 'boomerang' // thrown out and coming home, hits on both ways
  | 'hook'    // catches the first hero or monster on a line and drags it in
  | 'ricochet' // the hero bounces from foe to foe
  | 'echo'    // everything passed on the way since the chain began is cut now
  | 'swap'    // trades places with the foe pointed at
  | 'guard';  // meets the next blow of a hero; the following step is stronger for it
export type FollowTrigger = 'cast' | 'hit';
export type FollowCc = 'airborne' | 'stun' | 'slow' | 'root' | 'knockback' | 'pull' | 'silence' | 'burn';

export interface FollowUpSpec {
  kind: FollowKind;
  vi: string;
  en: string;
  on: FollowTrigger;
  /** Empowered clicks granted per trigger. */
  charges: number;
  windowSec: number;
  /** Reach (line/arc/chain) or travel distance (burst/slam/shadow). */
  range: number;
  /** Half width for lines, radius for areas. */
  radius: number;
  /** Damage multiplier on the follow-up base, per hit. */
  dmg: number;
  hits: number;
  cc?: FollowCc;
  /** Bonus damage: % of the target's missing HP (capped server side). */
  exec?: number;
  /** Heal: % of damage dealt. */
  heal?: number;
  /** Shield: % of own max HP on the first contact of a swing. */
  shield?: number;
  /** Key combos of the band that grant it (Q, W+Q, S+Q). All when left out. */
  from?: SkillVariant[];
  /**
   * Used by pressing the skill's own key again instead of clicking, so basic attacks fit in between.
   * It has a pocket of its own: Q, E and an after-R stance can all be ready at the same time.
   */
  recast?: boolean;
  /** The steps after this one, in order, each opened once the charges before it are spent. */
  then?: FollowUpSpec[];
  /** First step only: what waits at the anchor. A seed lies where the player pointed, a double stands where the hero stood. */
  plant?: 'seed' | 'double';
  /** Goes off at the anchor instead of where the player points. */
  atAnchor?: boolean;
  /** Fields: seconds between two hits, and whether they move with the hero. */
  every?: number;
  own?: boolean;
  /** Hitting a hero or a monster gives one charge back, once per cast. */
  refresh?: boolean;
  /** Minimum time between two arms, when longer than FOLLOW_REARM_MS. */
  rearmMs?: number;
  /** Against jungle monsters: damage multiplier and heal in % of the damage dealt. */
  jungle?: { dmg: number; heal: number };
  color: number;
}

/** Server base for a follow-up hit, before level, items, form and crit scaling. */
export const FOLLOW_BASE_DAMAGE = 96;
/** Minimum time between two arms of the same band (anti spam). */
export const FOLLOW_REARM_MS = 2200;
export const FOLLOW_MAX_TARGETS = 5;

type Opt = Partial<Pick<FollowUpSpec, 'charges' | 'windowSec' | 'hits' | 'cc' | 'exec' | 'heal' | 'shield' | 'on' | 'from' | 'then' | 'plant' | 'atAnchor' | 'every' | 'own' | 'refresh' | 'rearmMs' | 'jungle'>>;
const f = (kind: FollowKind, vi: string, en: string, range: number, radius: number, dmg: number, color: number, o: Opt = {}): FollowUpSpec => ({
  kind, vi, en, range, radius, dmg, color,
  on: o.on ?? 'cast', charges: o.charges ?? 1, windowSec: o.windowSec ?? 3.5, hits: o.hits ?? 1,
  ...(o.cc ? { cc: o.cc } : {}),
  ...(o.exec ? { exec: o.exec } : {}),
  ...(o.heal ? { heal: o.heal } : {}),
  ...(o.shield ? { shield: o.shield } : {}),
  ...(o.from ? { from: o.from } : {}),
  ...(o.then ? { then: o.then } : {}),
  ...(o.plant ? { plant: o.plant } : {}),
  ...(o.atAnchor ? { atAnchor: true } : {}),
  ...(o.every ? { every: o.every } : {}),
  ...(o.own ? { own: true } : {}),
  ...(o.refresh ? { refresh: true } : {}),
  ...(o.rearmMs ? { rearmMs: o.rearmMs } : {}),
  ...(o.jungle ? { jungle: o.jungle } : {}),
});

/** A chain on the skill's own key: `steps[0]` right after the skill, the others one press later each. */
const chain = (rearmMs: number, ...steps: FollowUpSpec[]): FollowUpSpec => ({
  ...steps[0], recast: true, rearmMs, ...(steps.length > 1 ? { then: steps.slice(1) } : {}),
});

export const HERO_FOLLOW_UPS: Partial<Record<FighterId, { q?: FollowUpSpec; e?: FollowUpSpec; r?: FollowUpSpec }>> = {
  // --- Straw Hats
  luffy: { q: chain(6000,
    f('dash', 'Súng Phóng Cao Su', 'Rubber Slingshot', 7, 1.3, 0.5, 0xef4444, { charges: 2, windowSec: 4.2, cc: 'slow' }),
    f('return', 'Giật Dây Cao Su', 'Rubber Snap-Back', 20, 1.7, 1.25, 0xef4444, { cc: 'airborne' })) },
  luffy_post_ts: { q: chain(6500,
    f('ricochet', 'Nảy Bóng Cao Su', 'Rubber Ball Bounce', 8, 1.4, 0.62, 0xff2948, { hits: 3, windowSec: 4 }),
    f('slam', 'Búa Trời Bật Nảy', 'Bouncing Sky Mallet', 7, 3.2, 1.15, 0xf8fafc, { cc: 'airborne' })) },
  zoro: {
    q: f('wave', 'Phi Trảm Tam Kiếm', 'Three-Blade Flying Cut', 10, 1.2, 1.2, 0x22c55e, { charges: 2, windowSec: 4, from: ['N'] }),
    e: chain(6500,
      f('guard', 'Thế Thủ Tam Kiếm', 'Three-Blade Guard', 0, 2.6, 0, 0x22c55e, { windowSec: 3.2 }),
      f('dash', 'Sư Tử Ca', 'Lion Song', 8, 1.3, 1.5, 0x34ff92, { exec: 6 })),
  },
  zoro_pre_ts: {
    q: chain(6000,
      f('dash', 'Quỷ Trảm', 'Oni Cutter', 6.5, 1.3, 0.8, 0x9dff6a, { windowSec: 4 }),
      f('nova', 'Long Quyển', 'Dragon Twister', 0, 3.6, 0.95, 0x9dff6a, { cc: 'airborne' })),
    e: f('reach', 'Chém Hồi Mã', 'Turnback Long Cut', 8.5, 1.1, 1.8, 0x4ade80, { exec: 8, from: ['S'] }),
  },
  sanji: {
    q: chain(6000,
      f('dash', 'Đạp Không', 'Sky Walk', 6.5, 1.2, 0.6, 0xff7a1e, { windowSec: 4 }),
      f('slam', 'Gót Lửa Giáng', 'Burning Heel Drop', 6.5, 3, 1.3, 0xff7a1e, { cc: 'airborne' })),
    e: f('nova', 'Vòng Lửa Ma Cước', 'Hellfire Heel Ring', 0, 4.6, 1.6, 0xf97316, { cc: 'burn', from: ['N'] }),
  },
  sanji_pre_ts: {
    q: f('cleave', 'Quét Chân Sườn Cừu', 'Rack Sweep Kick', 5.2, 0, 1.55, 0xfbbf24, { on: 'hit', cc: 'knockback' }),
    e: chain(5500, f('spin', 'Đá Xoay Bàn Tiệc', 'Party Table Spin', 0, 3.8, 0.5, 0xff8a2c, { hits: 3, cc: 'slow', windowSec: 3.5 })),
  },
  nami_pre_ts: {
    q: f('chain', 'Gậy Sét Nhảy Cóc', 'Hopping Spark Staff', 6.5, 0, 1.2, 0x60a5fa, { on: 'hit', cc: 'slow' }),
    e: chain(6000, f('burst', 'Ảo Ảnh Giáng Sét', 'Mirage Thunder Trap', 24, 3.2, 1.45, 0x7fd4ff, { atAnchor: true, plant: 'double', cc: 'stun', windowSec: 4 })),
  },
  nami_storm: { e: chain(5500, f('field', 'Mây Giông Zeus', 'Zeus Storm Cloud', 8, 3, 0.42, 0x38bdf8, { hits: 4, every: 0.45, cc: 'slow', windowSec: 3.6 })) },
  usopp_sogeking: {
    q: chain(5500, f('field', 'Địa Ngục Đinh', 'Caltrop Hell', 6, 3.2, 0.3, 0xffa83e, { hits: 4, every: 0.5, cc: 'slow', windowSec: 3.5 })),
    e: f('pierce', 'Đạn Sao Lửa', 'Fire Star Round', 13, 0.9, 1.6, 0xfb923c, { cc: 'burn' }),
  },
  usopp_snipe: { e: chain(6000, f('burst', 'Sói Xung Kích', 'Impact Wolf', 24, 3.3, 1.7, 0x8cff5a, { atAnchor: true, plant: 'seed', cc: 'airborne', windowSec: 4.5 })) },
  chopper_pre_ts: { q: chain(6000, f('slam', 'Dấu Móng Hoa Đào', 'Cherry Hoof Print', 6.5, 2.9, 1.4, 0xff8fb8, { cc: 'knockback', windowSec: 3.5 })) },
  chopper_monster: {
    q: f('cleave', 'Húc Sừng Khổng Lồ', 'Giant Horn Toss', 4.8, 0, 1.4, 0xf472b6, { on: 'hit', cc: 'knockback', shield: 8 }),
    e: chain(6500,
      f('guard', 'Cầu Lông Phòng Thủ', 'Fur Ball Guard', 0, 2.8, 0, 0xffad64, { windowSec: 3.2, shield: 8 }),
      f('nova', 'Bung Lông Phản Chấn', 'Fur Burst', 0, 4, 1.2, 0xffad64, { cc: 'knockback' })),
  },
  robin_pre_ts: { q: chain(5500, f('field', 'Đồng Hoa Tay', 'Field of Hands', 8, 3, 0.36, 0xd7a2ff, { hits: 4, every: 0.42, cc: 'root', windowSec: 3.5 })) },
  robin_bloom: { e: chain(6500, f('return', 'Hoán Thân Hoa', 'Bloom Body Swap', 20, 2.6, 1.45, 0xff6fc0, { plant: 'double', cc: 'root', windowSec: 4 })) },
  franky_pre_ts: { q: chain(5500, f('boomerang', 'Nắm Đấm Xích', 'Chain-Fist Strong Right', 10, 1.3, 0.8, 0xc93a30, { hits: 2, cc: 'slow', windowSec: 3.5 })) },
  franky_cyborg: {
    q: chain(6000, f('burst', 'Hỏa Tiễn Vai', 'Shoulder Rockets', 10, 2.1, 0.55, 0x3cffff, { charges: 3, windowSec: 4 })),
    e: f('nova', 'Radar Chấn Động', 'Shock Radar Pulse', 0, 4.4, 1.15, 0x67e8f9, { cc: 'slow', shield: 10 }),
  },
  brook_pre_ts: { q: chain(6000, f('echo', 'Khúc Ca Tra Kiếm', 'Three-Pace Hum: Sheathed', 20, 1.7, 1.75, 0xc7edff, { cc: 'slow', windowSec: 3.6 })) },
  brook_soul: { e: chain(6500,
    f('dash', 'Hồn Lướt', 'Drifting Soul', 7, 1.4, 0.8, 0x8fdcff, { plant: 'double', cc: 'slow', windowSec: 4.2 }),
    f('return', 'Hồn Nhập Xác', 'Soul Comes Home', 20, 1.7, 1, 0x8fdcff, { cc: 'slow' })) },
  jinbe_tide: { q: chain(6000, f('boomerang', 'Thủy Triều Cuốn Về', 'Ebb Tide', 8.5, 1.9, 0.75, 0x2cafff, { hits: 2, cc: 'pull', shield: 9, windowSec: 3.5 })) },
  // --- Warlords, Marines, rivals
  boa_empress: {
    q: chain(6000, f('pierce', 'Nụ Hôn Súng Lục', 'Pistol Kiss', 11, 0.9, 0.8, 0xff4fa8, { charges: 2, cc: 'slow', windowSec: 3.8 })),
    e: f('slam', 'Gót Đá Mê Hoặc', 'Stone-Heart Heel', 5.5, 3, 1.7, 0xf9a8d4, { cc: 'root', from: ['W'] }),
  },
  smoker_white: {
    q: chain(6000, f('hook', 'Bạch Xà', 'White Snake', 10, 1.1, 1.3, 0xd7f6ff, { cc: 'pull', windowSec: 3.6 })),
    e: f('nova', 'Vòng Khói Trói Buộc', 'Binding Smoke Ring', 0, 4.8, 1.25, 0xe2e8f0, { cc: 'root', from: ['W'] }),
  },
  law_surgeon: { q: chain(6500,
    f('swap', 'Hoán Vị', 'Shambles', 8, 1.6, 1.15, 0x4fd8ff, { cc: 'silence', windowSec: 4 }),
    f('return', 'Hoán Vị: Trở Về', 'Shambles: Return', 20, 1.5, 0.8, 0x4fd8ff, { exec: 6 })) },
  ace_flame: {
    q: chain(6000, f('burst', 'Đom Đóm Lửa', 'Firefly Blaze', 24, 3.2, 1.5, 0xff6a14, { atAnchor: true, plant: 'seed', cc: 'burn', windowSec: 4.5 })),
    e: f('slam', 'Quyền Lửa Rơi', 'Falling Fire Fist', 6, 3.2, 1.75, 0xea580c, { cc: 'burn', from: ['W'] }),
  },
  enel_god: { q: chain(6500,
    f('ricochet', 'Lôi Thân', 'Lightning Body', 8.5, 1.4, 0.7, 0x5fc8ff, { hits: 3, windowSec: 4 }),
    f('burst', 'Lôi Trụ', 'Thunder Pillar', 9, 2.6, 0.95, 0xfde047, { cc: 'stun' })) },
  magellan_venom: { q: chain(6000, f('field', 'Đầm Độc', 'Venom Pool', 6, 3.4, 0.3, 0xa855f7, { hits: 5, every: 0.4, cc: 'slow', heal: 25, windowSec: 3.6 })) },
  marco_phoenix: { q: chain(6500,
    f('dash', 'Phượng Hoàng Bổ Nhào', 'Phoenix Dive', 7.5, 1.5, 0.8, 0x1fd8ff, { heal: 20, windowSec: 4 }),
    f('nova', 'Lửa Xanh Hồi Sinh', 'Blue Rebirth Flame', 0, 4.2, 0.8, 0x1fd8ff, { heal: 25, shield: 8, cc: 'slow' })) },
  doflamingo_string: { e: chain(6000, f('hook', 'Dây Giật Con Rối', 'Puppet String Yank', 10, 1, 1.35, 0xff6fb5, { cc: 'pull', windowSec: 3.6 })) },
  kizaru_light: {
    q: chain(7000, f('dash', 'Gương Bát Xích', 'Mirror of Light', 8, 1.2, 0.7, 0xffe37a, { charges: 2, windowSec: 4 })),
    e: chain(6000, f('burst', 'Mưa Ánh Sáng', 'Rain of Light', 10.5, 1.9, 0.5, 0xffd640, { charges: 3, windowSec: 4 })),
  },
  akainu_magma: {
    q: chain(6000, f('field', 'Hồ Dung Nham', 'Magma Pool', 8, 3.1, 0.33, 0xff5a1e, { hits: 5, every: 0.4, cc: 'burn', windowSec: 3.6 })),
    e: f('slam', 'Nắm Đấm Dung Nham', 'Magma Fist Crash', 6, 3.3, 1.85, 0xdc2626, { cc: 'burn', from: ['W'] }),
  },
  aokiji_frost: {
    q: f('cleave', 'Kiếm Băng Quét Ngang', 'Sweeping Ice Blade', 5.5, 0, 1.5, 0x7dd3fc, { on: 'hit', cc: 'root' }),
    e: chain(6500, f('field', 'Kỷ Băng Hà', 'Little Ice Age', 0, 4.4, 0.45, 0x9fe9ff, { hits: 3, every: 0.5, cc: 'root', windowSec: 3.4 })),
  },
  katakuri_mochi: { e: chain(6500,
    f('guard', 'Thấy Trước Tương Lai', 'Foresight', 0, 2.6, 0, 0xc4b5fd, { windowSec: 3.2 }),
    f('shadow', 'Đòn Đáp Từ Tương Lai', 'Foreseen Back Strike', 7, 2.6, 1.55, 0xc4b5fd, { cc: 'stun' })) },
  fujitora_gravity: { e: chain(6500, f('field', 'Giếng Trọng Lực', 'Gravity Well', 9, 3.5, 0.45, 0xa86bff, { hits: 3, every: 0.5, cc: 'pull', windowSec: 3.6 })) },
  kaido: {
    q: chain(6500, f('dash', 'Lôi Minh Bát Quái', 'Thunder Bagua', 8, 1.7, 1.6, 0x8b7bff, { cc: 'stun', windowSec: 3.6 })),
    e: f('slam', 'Lôi Minh Giáng Chùy', 'Thunder Club Descent', 6.5, 3.8, 2.0, 0x6366f1, { cc: 'stun', from: ['W'] }),
  },
  bigmom_soul: {
    q: f('spin', 'Vòng Hồn Mặt Trời', 'Sun-Soul Whirl', 0, 4.4, 0.6, 0xfacc15, { hits: 3, cc: 'burn', heal: 20 }),
    e: chain(7000,
      f('field', 'Zeus & Prometheus', 'Zeus & Prometheus', 0, 3.9, 0.23, 0xffb03a, { hits: 5, every: 0.5, own: true, cc: 'burn', windowSec: 4 }),
      f('burst', 'Pháo Homie', 'Homie Cannon', 9, 2.9, 0.85, 0xff8a1c, { cc: 'knockback' })),
  },
  // Jungle assassin: Soru dashes on Q, a Geppo leap into Rokuogan on E, everything back after a kill.
  lucci_cp0: {
    q: chain(5000, f('dash', 'Soru · Vuốt Báo', 'Soru: Leopard Claw', 7, 1.4, 0.95, 0xffb02d,
      { charges: 2, windowSec: 4.5, exec: 5, refresh: true, jungle: { dmg: 1.4, heal: 12 } })),
    e: chain(5000, f('slam', 'Geppo · Lục Vương Thương', 'Geppo: Six King Pistol', 7.5, 3.2, 1.4, 0xffb02d,
      { cc: 'airborne', jungle: { dmg: 1.4, heal: 12 } })),
  },
  loki_elbaf: {
    q: f('slam', 'Búa Khổng Lồ Elbaf', 'Elbaf Giant Hammer', 6.5, 3.8, 1.9, 0x93c5fd, { cc: 'airborne', from: ['W'] }),
    e: chain(6500, f('boomerang', 'Ném Búa Ragnir', 'Ragnir Throw', 11, 1.6, 0.85, 0xb28bff, { hits: 2, cc: 'stun', windowSec: 3.6 })),
  },
  sengoku_buddha: {
    q: f('nova', 'Sóng Phật Chưởng', 'Golden Palm Wave', 0, 5, 1.45, 0xfcd34d, { cc: 'knockback', from: ['W'] }),
    e: chain(7000,
      f('guard', 'Kim Thân Hộ Pháp', 'Golden Body', 0, 3, 0, 0xffc93a, { windowSec: 3.2, shield: 10 }),
      f('wave', 'Phật Chưởng', 'Buddha Palm', 9, 2.4, 1.3, 0xffc93a, { cc: 'knockback' })),
  },
  shanks_crimson: {
    q: chain(6500,
      f('dash', 'Bộ Pháp Tứ Hoàng', 'Emperor Step', 7, 1.3, 0.65, 0xdc2626, { windowSec: 4 }),
      f('wave', 'Thần Tị', 'Divine Departure', 11, 1.6, 1.4, 0xff1f45, { cc: 'knockback' })),
    e: f('nova', 'Bá Khí Lan Tỏa', 'Spreading Conqueror Aura', 0, 5, 1.3, 0xef4444, { cc: 'slow', from: ['S'] }),
  },
  garp_fist: {
    q: f('reach', 'Quyền Thương Xa', 'Long-Reach Love Fist', 7.5, 1.6, 1.7, 0xf59e0b, { on: 'hit', cc: 'knockback' }),
    e: chain(6500, f('burst', 'Đạn Pháo Nắm Đấm', 'Cannonball Fists', 11, 2.1, 0.6, 0x249aff, { charges: 3, windowSec: 4 })),
  },
  whitebeard_quake: {
    q: chain(6500, f('field', 'Hải Chấn', 'Sea Quake', 8, 3.7, 0.75, 0xe5f4ff, { hits: 2, every: 0.6, cc: 'airborne', windowSec: 3.6 })),
    e: f('wave', 'Chấn Động Không Gian', 'Rippling Air Quake', 9, 2.2, 1.55, 0xe5e7eb, { cc: 'knockback' }),
  },
  blackbeard_dark: {
    q: chain(7000,
      f('hook', 'Hắc Thủy', 'Dark Water', 9.5, 1.3, 0.75, 0x8b5cf6, { cc: 'pull', heal: 15, windowSec: 4 }),
      f('reach', 'Chấn Quyền Áp Sát', 'Point-Blank Quake', 5, 1.9, 1.2, 0xe5e7eb, { cc: 'knockback' })),
    e: f('nova', 'Hố Đen Hút Vào', 'Swallowing Dark Hole', 0, 4.6, 1.3, 0x581c87, { cc: 'pull', heal: 22, from: ['W'] }),
  },
  rayleigh_dark: {
    q: chain(6500, f('shadow', 'Bước Chân Minh Vương', 'Dark King Step', 7.5, 2.4, 0.9, 0xffcf66, { charges: 2, windowSec: 4 })),
    e: f('cleave', 'Chém Bá Khí Bao Phủ', 'Haki-Coated Arc', 6, 0, 1.1, 0xa78bfa, { charges: 2, windowSec: 3.5, from: ['W'] }),
  },
  roger_king: {
    q: f('slam', 'Thiên Ly Giáng Thế', 'Heaven-Parting Descent', 6.5, 3.6, 1.85, 0xfde047, { cc: 'stun', from: ['N'] }),
    e: chain(6500,
      f('cleave', 'Tam Liên Vương Kiếm', 'King Blade Trilogy', 5.4, 0, 0.55, 0xfacc15, { charges: 2, windowSec: 4 }),
      f('slam', 'Nhát Kết Hải Tặc Vương', 'Pirate King Finale', 6, 3, 0.9, 0xd4002a, { cc: 'airborne', exec: 6 })),
  },
};

/**
 * After-R stances: for a few seconds after the ultimate, basic attacks change.
 * Several clicks (charges) inside the window; the window starts when R is cast
 * and is extended by the ultimate's own duration.
 */
const stance = (kind: FollowKind, vi: string, en: string, range: number, radius: number, dmg: number, color: number, charges: number, windowSec: number, o: Opt = {}) =>
  f(kind, vi, en, range, radius, dmg, color, { ...o, charges, windowSec });
export const HERO_ULT_STANCES: Partial<Record<FighterId, FollowUpSpec>> = {
  kizaru_light: stance('dash', 'Kiếm Ánh Sáng Lướt', 'Light-Sabre Rush', 9, 1.3, 1.25, 0xfde68a, 6, 6),
  marco_phoenix: stance('wave', 'Sóng Lửa Xanh Tái Sinh', 'Rebirth Blue-Flame Wave', 10, 1.6, 1.05, 0x38bdf8, 5, 6, { heal: 30 }),
  lucci_cp0: stance('reach', 'Lam Cước Tàn Ảnh', 'Afterimage Tempest Kick', 9.5, 1.2, 1.35, 0xfbbf24, 4, 5, { exec: 6 }),
  zoro: stance('wave', 'Phi Trảm Cửu Kiếm', 'Nine-Blade Flying Cut', 12, 1.6, 1.3, 0x22c55e, 5, 6),
  enel_god: stance('chain', 'Lôi Thần Nhảy Sét', 'Thunder God Arc', 10, 0, 1.2, 0xfde047, 4, 5, { cc: 'slow' }),
  luffy_post_ts: stance('slam', 'Bật Nảy Giải Phóng', 'Liberated Bounce', 7, 3.4, 1.3, 0xf8fafc, 3, 6),
  kaido: stance('cleave', 'Quét Chùy Bát Quái', 'Eight-Trigram Club Sweep', 7, 0, 1.4, 0x6366f1, 4, 6, { cc: 'knockback' }),
  shanks_crimson: stance('wave', 'Dư Âm Thần Ly', 'Lingering Divine Cut', 14, 1.8, 1.4, 0xdc2626, 3, 6),
  akainu_magma: stance('burst', 'Mưa Nắm Đấm Dung Nham', 'Magma Fist Rain', 10, 3, 1.25, 0xdc2626, 4, 6, { cc: 'burn' }),
  aokiji_frost: stance('pierce', 'Giáo Băng Kỷ Hà', 'Ice-Age Lance', 13, 1, 1.2, 0x7dd3fc, 4, 6, { cc: 'slow' }),
  ace_flame: stance('pierce', 'Liên Thanh Hỏa Súng', 'Rapid Flame Guns', 12, 0.9, 0.95, 0xf97316, 6, 5, { cc: 'burn' }),
  sanji: stance('spin', 'Vũ Điệu Lửa Địa Ngục', 'Hellfire Dance', 0, 4.4, 0.55, 0xf97316, 4, 6, { hits: 3, cc: 'burn' }),
  katakuri_mochi: stance('reach', 'Giáo Mochi Đoán Trước', 'Foreseen Mochi Spear', 10, 1.2, 1.3, 0xc4b5fd, 4, 6),
  whitebeard_quake: stance('wave', 'Dư Chấn Bầu Trời', 'Sky-Splitting Aftershock', 12, 2.4, 1.35, 0xe5e7eb, 3, 6, { cc: 'knockback' }),
  roger_king: stance('cleave', 'Bá Vương Quét Ngang', 'Supreme King Sweep', 7.5, 0, 1.45, 0xfacc15, 4, 6, { exec: 6 }),
  brook_soul: stance('shadow', 'Hồn Kiếm Xuyên Bóng', 'Soul-Blade Shadow Step', 8, 2.4, 1.3, 0xa48bff, 4, 6, { cc: 'slow' }),
  doflamingo_string: stance('pierce', 'Chỉ Bạch Xuyên Không', 'White-String Lances', 13, 0.9, 1.1, 0xf472b6, 5, 6, { cc: 'slow' }),
  law_surgeon: stance('shadow', 'Phòng Mổ Liên Hoàn', 'Room Chain Surgery', 9, 2.2, 1.3, 0x38bdf8, 4, 6),
  garp_fist: stance('reach', 'Quyền Thiên Thạch', 'Meteor Fist Reach', 9, 1.8, 1.45, 0xf59e0b, 3, 6, { cc: 'knockback' }),
  boa_empress: stance('pierce', 'Tên Ái Mộ Liên Hoàn', 'Volley of Adoration', 12, 1, 1.1, 0xf9a8d4, 5, 6, { cc: 'slow' }),
};

export function followUpFor(id: string, band: FollowBand | null | undefined): FollowUpSpec | undefined {
  if (!band) return undefined;
  if (band === 'R') return HERO_ULT_STANCES[id as FighterId];
  const kit = HERO_FOLLOW_UPS[id as FighterId];
  return band === 'Q' ? kit?.q : kit?.e;
}

/** Band of a skill slot, with the ultimate as 'R'. */
export function followBandOfSkill(slot?: string): FollowBand | null {
  return slot === 'O_ult' ? 'R' : skillBand(slot);
}

/** Follow-up of one exact skill slot (plain, W+ or S+ combo); generic bot slots match all. */
export function followUpForSlot(id: string, slot?: string): FollowUpSpec | undefined {
  if (slot === 'O_ult') return followUpFor(id, 'R');
  const s = followUpFor(id, skillBand(slot));
  const v = slotVariant(slot);
  if (!s || !v) return undefined;
  return v === '*' || !s.from || s.from.includes(v) ? s : undefined;
}

/** Normalises a movement state or packet slot (`skill_W_U`, `phase_U_neutral`, `skill_U`) to a skill slot. */
export function stateSkillSlot(state?: string): string | undefined {
  if (!state) return undefined;
  const m = /^(?:skill|phase)_(.+)$/.exec(state);
  const s = m ? m[1] : state;
  return s === 'U' || s === 'I' ? 'skill_' + s : s;
}

export const followSlot = (band: FollowBand) => `follow_${band}` as const;
/** Strikes a player opened with the key itself carry the number of the step: `follow_Q1`, `follow_Q2`. */
export const recastSlot = (band: FollowBand, step: number) => `follow_${band}${step + 1}` as const;
export function followBandOf(slot?: string): FollowBand | null {
  const m = slot ? /^follow_([QER])\d?$/.exec(slot) : null;
  return m ? m[1] as FollowBand : null;
}
/** The step of a chain, 0 being the first press after the skill. */
export const chainStep = (s: FollowUpSpec, step: number): FollowUpSpec | undefined => (step <= 0 ? s : s.then?.[step - 1]);
export const chainSteps = (s: FollowUpSpec): FollowUpSpec[] => [s, ...(s.then ?? [])];

/** Areas centred on the aimed point (or the landing spot). */
export const followAtPoint = (k: FollowKind) => k === 'burst' || k === 'slam' || k === 'field';
/** Areas centred on the hero. */
export const followAroundSelf = (k: FollowKind) => k === 'nova' || k === 'spin' || k === 'chain' || k === 'shadow';

/** Follow-ups that move the hero (server allows a dash-sized step while one is armed). */
export function followDashes(id: string, band: FollowBand | null): boolean {
  const k = followUpFor(id, band)?.kind;
  return k === 'slam' || k === 'shadow' || k === 'dash' || k === 'ricochet';
}

/** Steps of a chain that carry the hero itself. */
export const chainMoves = (k: FollowKind) => k === 'dash' || k === 'slam' || k === 'shadow' || k === 'ricochet' || k === 'return' || k === 'swap';

/** Lenient server reach from the attacker to a target (latency and body radius included). */
export function followReach(s: FollowUpSpec): number {
  // The hero may have walked on while these are still at work.
  if (s.kind === 'field' || s.kind === 'boomerang' || s.kind === 'return' || s.kind === 'echo' || s.atAnchor) return 26;
  if (s.kind === 'ricochet') return s.range + 5;
  if (followAtPoint(s.kind)) return s.range + s.radius + 4;
  if (s.kind === 'nova' || s.kind === 'spin') return s.radius + 4;
  if (s.kind === 'shadow') return s.radius + 5;
  if (s.kind === 'dash') return s.range + 6; // reported from the end of the dash
  return s.range + 4;
}

/** Client search radius around the strike origin before the shape test. */
export function followSearchRange(s: FollowUpSpec): number {
  if (followAtPoint(s.kind) || s.kind === 'nova' || s.kind === 'spin' || s.kind === 'shadow') return s.radius + 1.5;
  return s.range + 1.5;
}

export interface FollowPoint { x: number; z: number }

/** Where an aimed follow-up lands: the aim clamped to the travel distance. */
export function followImpactPoint(s: FollowUpSpec, from: FollowPoint, aim: FollowPoint): FollowPoint {
  const dx = aim.x - from.x, dz = aim.z - from.z;
  const d = Math.hypot(dx, dz);
  if (d <= s.range || d < 1e-3) return { x: aim.x, z: aim.z };
  return { x: from.x + dx / d * s.range, z: from.z + dz / d * s.range };
}

/**
 * Shape test used by the client to pick targets.
 * `o` is the hero after any movement, `dir` the unit aim direction, `p` the impact point.
 */
export function followHitTest(s: FollowUpSpec, o: FollowPoint, dir: FollowPoint, p: FollowPoint, t: FollowPoint, bodyR: number): boolean {
  if (followAtPoint(s.kind)) return Math.hypot(t.x - p.x, t.z - p.z) <= s.radius + bodyR;
  const dx = t.x - o.x, dz = t.z - o.z;
  const d = Math.hypot(dx, dz);
  switch (s.kind) {
    case 'nova':
    case 'spin':
    case 'shadow':
      return d <= s.radius + bodyR;
    case 'chain':
      return d <= s.range + bodyR;
    case 'cleave': {
      if (d > s.range + bodyR) return false;
      if (d < 1.6) return true;
      return (dx * dir.x + dz * dir.z) / d >= 0.17; // about ±80°
    }
    default: {
      const along = dx * dir.x + dz * dir.z;
      const perp = Math.abs(dx * dir.z - dz * dir.x);
      return along >= -0.6 && along <= s.range + bodyR && perp <= s.radius + bodyR;
    }
  }
}

export function followCrowdControl(cc?: FollowCc): CrowdControlSpec | null {
  switch (cc) {
    case 'airborne': return { kind: 'airborne', durationMs: 600, liftHeightM: 1.8 };
    case 'stun': return { kind: 'stun', durationMs: 650 };
    case 'slow': return { kind: 'slow', durationMs: 1600, slowPct: 0.35 };
    case 'root': return { kind: 'root', durationMs: 800 };
    case 'knockback': return { kind: 'knockback', durationMs: 240, distanceM: 3.2 };
    case 'pull': return { kind: 'pull', durationMs: 260, distanceM: 3 };
    case 'silence': return { kind: 'silence', durationMs: 1000 };
    default: return null;
  }
}

/* ---------- server state ---------- */

export interface FollowState {
  band: FollowBand | null;
  charges: number;
  until: number;
  /** One click can hit several targets (and several times for `spin`) inside this grace. */
  swings: Map<string, Swing>;
  readyAt: { Q: number; E: number; R: number };
  /** Strikes used with the skill's own key (`recast`), kept apart from the clicks. */
  recast: { Q?: RecastPocket; E?: RecastPocket };
  /** A stance of a chain stands until then; one that was struck strengthens the answer until `answerUntil`. */
  guardUntil: number;
  answerUntil: number;
  /** The way a bot covers with a step, and where it is still rushing to. */
  moved?: { from: FollowPoint; to: FollowPoint };
  glide?: FollowPoint & { until: number };
}

/** One strike that has gone out, under the slot its hits are reported with. */
export interface Swing { spec: FollowUpSpec; until: number; hits: number; on: Map<string, number>; /** centre of an area */ x?: number; z?: number }
export interface RecastPocket {
  step: number;
  charges: number;
  until: number;
  refreshed: boolean;
  /** Metres the steps of this chain may still carry the hero. */
  budget: number;
  /** The others have been shown the seed or the double. */
  planted?: boolean;
  /** Where a bot's chain began. */
  home?: FollowPoint;
}
/** How long the stance of a `guard` step stands. */
export const GUARD_STEP_MS = 850;
/** What a stance that was struck adds to the answer. */
export const GUARD_ANSWER = 1.5;
/** Every press keeps the chain open at least this long. */
export const CHAIN_HOLD_MS = 2200;
const LATENCY_MS = 500;

export function createFollowState(): FollowState {
  return { band: null, charges: 0, until: 0, swings: new Map(), readyAt: { Q: 0, E: 0, R: 0 }, recast: {}, guardUntil: 0, answerUntil: 0 };
}

const travelOf = (s: FollowUpSpec): number =>
  s.kind === 'return' ? 24 : s.kind === 'ricochet' ? (s.range + 1) * s.hits
    : s.kind === 'dash' || s.kind === 'slam' || s.kind === 'shadow' || s.kind === 'swap' ? (s.range + 2) * s.charges : 2 * s.charges;
const openPocket = (s: FollowUpSpec, nowMs: number): RecastPocket => ({
  step: 0, charges: s.charges, until: nowMs + s.windowSec * 1000 + LATENCY_MS, refreshed: false,
  budget: chainSteps(s).reduce((sum, x) => sum + travelOf(x), 0),
});

/** Arms a follow-up when this exact skill (combo) grants one with this trigger. */
export function armFollow(st: FollowState, id: string, slot: string | undefined, trigger: FollowTrigger, nowMs: number, extraMs = 0): boolean {
  const s = followUpForSlot(id, slot);
  const band = followBandOfSkill(slot);
  if (!s || !band || s.on !== trigger || nowMs < st.readyAt[band]) return false;
  if (s.recast && band !== 'R') {
    // The player's clock started a moment earlier than this one.
    st.readyAt[band] = nowMs + (s.rearmMs ?? FOLLOW_REARM_MS) - 350;
    st.recast[band] = openPocket(s, nowMs + extraMs);
    return true;
  }
  // An after-R stance is not replaced by a Q/E follow-up while it lasts.
  if (band !== 'R' && st.band === 'R' && st.charges > 0 && nowMs <= st.until) return false;
  st.readyAt[band] = nowMs + FOLLOW_REARM_MS;
  st.band = band;
  st.charges = s.charges;
  st.until = nowMs + extraMs + s.windowSec * 1000 + 500; // latency slack over the client window
  return true;
}

/** Only one refund per cast, and only for hitting someone worth hunting. */
export const recastRefunds = (s: FollowUpSpec, targetKind: string, refreshed: boolean) =>
  !!s.refresh && !refreshed && (targetKind === 'hero' || targetKind === 'monster');

/** Killing a hero hands a chasing hero all dashes back at once. Returns true when there was something to give. */
export function rechargeRecast(st: FollowState, id: string, nowMs: number): boolean {
  const s = followUpFor(id, 'Q');
  if (!s?.recast || !s.refresh) return false;
  st.recast.Q = openPocket(s, nowMs);
  return true;
}

/** Metres the hero may cross at dash speed right now, from the strikes of its chains. */
export function chainBudget(st: FollowState, nowMs: number): number {
  let m = 0;
  for (const p of [st.recast.Q, st.recast.E]) if (p && nowMs <= p.until) m += p.budget;
  return m;
}
export function spendBudget(st: FollowState, meters: number): void {
  for (const p of [st.recast.Q, st.recast.E]) {
    if (!p || meters <= 0) continue;
    const take = Math.min(p.budget, meters);
    p.budget -= take;
    meters -= take;
  }
}

/** Time in which the hits of a strike may come in, latency and travel included. */
export function strikeMs(s: FollowUpSpec): number {
  if (s.kind === 'field') return (s.every ?? 0.4) * 1000 * s.hits + 900;
  if (s.kind === 'boomerang') return 2000;
  if (s.kind === 'ricochet') return s.hits * 220 + 600;
  return 900 + (s.hits - 1) * 200;
}

/**
 * The player pressed the key again: the current step of the chain goes out. Its hits come in under
 * `recastSlot(band, step)`. `step` guards against presses that no longer mean anything.
 */
export function spendRecast(st: FollowState, id: string, band: 'Q' | 'E', step: number | null, nowMs: number): { spec: FollowUpSpec; step: number } | null {
  const first = followUpFor(id, band), p = st.recast[band];
  if (!first?.recast || !p || p.charges <= 0 || nowMs > p.until || (step !== null && step !== p.step)) return null;
  const used = p.step, spec = chainStep(first, used);
  if (!spec) return null;
  p.charges -= 1;
  const next = p.charges > 0 ? undefined : chainStep(first, used + 1);
  if (next) {
    p.step = used + 1;
    p.charges = next.charges;
  }
  p.until = Math.max(p.until, nowMs + CHAIN_HOLD_MS + LATENCY_MS);
  st.swings.set(step === null ? followSlot(band) : recastSlot(band, used), { spec, until: nowMs + strikeMs(spec), hits: 0, on: new Map() });
  return { spec, step: used };
}

/** The step another press of the key would play now. */
export function readyStep(st: FollowState, id: string, band: 'Q' | 'E', nowMs: number): FollowUpSpec | null {
  const p = st.recast[band], first = followUpFor(id, band);
  return first?.recast && p && p.charges > 0 && nowMs <= p.until ? chainStep(first, p.step) ?? null : null;
}

/** The strike a bot should spend next: its recasts first, then the armed click. */
export function readyFollowBand(st: FollowState, nowMs: number): FollowBand | null {
  for (const band of ['E', 'Q'] as const) {
    const r = st.recast[band];
    if (r && r.charges > 0 && nowMs <= r.until) return band;
  }
  return followView(st, nowMs)?.b ?? null;
}

export type FollowUse = {
  spec: FollowUpSpec;
  newSwing: boolean;
  firstOnTarget: boolean;
  /** One hit of a bot stands for the whole strike. */
  share: number;
  /** Step of the chain, 0 for clicks. */
  step: number;
};

/** Validates one follow-up hit. A new swing spends a charge; hits inside a swing ride on it. */
export function useFollow(st: FollowState, id: string, slot: string, targetKey: string, nowMs: number): FollowUse | null {
  const band = followBandOf(slot);
  const s = followUpFor(id, band);
  if (!s || !band) return null;
  const chained = !!s.recast && band !== 'R';
  const opened = st.swings.get(slot);
  if (opened && nowMs <= opened.until && opened.hits < FOLLOW_MAX_TARGETS * opened.spec.hits) {
    const before = opened.on.get(targetKey) ?? 0;
    // Strikes of a chain say how often they hit one target; clicks share one short window.
    if (!chained || (slot !== followSlot(band) && before < (opened.spec.kind === 'ricochet' ? 1 : opened.spec.hits))) {
      opened.hits += 1;
      opened.on.set(targetKey, before + 1);
      const p = chained ? st.recast[band as 'Q' | 'E'] : undefined;
      if (p && recastRefunds(opened.spec, targetKey.split(':')[0], p.refreshed)) {
        p.refreshed = true;
        p.charges += 1;
        p.budget += travelOf({ ...opened.spec, charges: 1 });
      }
      return { spec: opened.spec, newSwing: false, firstOnTarget: before === 0, share: 1, step: Math.max(0, Number(slot.slice(8) || 1) - 1) };
    }
  }
  if (chained) {
    if (slot !== followSlot(band)) return null; // a player's strike has to be opened by its press
    let used = spendRecast(st, id, band as 'Q' | 'E', null, nowMs);
    while (used && used.spec.dmg <= 0) used = spendRecast(st, id, band as 'Q' | 'E', null, nowMs);
    return used && { spec: used.spec, newSwing: true, firstOnTarget: true, share: used.spec.hits, step: used.step };
  }
  if (st.band !== band || st.charges <= 0 || nowMs > st.until) return null;
  st.charges -= 1;
  const slow = s.kind === 'field' || s.kind === 'boomerang';
  st.swings.set(slot, { spec: s, until: nowMs + (slow ? strikeMs(s) : 420 + (s.hits - 1) * 200), hits: 1, on: new Map([[targetKey, 1]]) });
  return { spec: s, newSwing: true, firstOnTarget: true, share: 1, step: 0 };
}

export type FollowView = { b: FollowBand; n: number; ms: number };
export function followView(st: FollowState, nowMs: number): FollowView | undefined {
  if (!st.band || st.charges <= 0 || nowMs > st.until) return undefined;
  return { b: st.band, n: st.charges, ms: Math.round(st.until - nowMs) };
}

/* ---------- text ---------- */

const KIND_TEXT: Record<FollowKind, { vi: string; en: string; icon: string }> = {
  reach: { vi: 'chém xa hơn', en: 'longer reach', icon: '🗡️' },
  cleave: { vi: 'quét vòng cung rộng', en: 'wide arc', icon: '🌙' },
  wave: { vi: 'phi trảm bay xa', en: 'flying wave', icon: '🌊' },
  pierce: { vi: 'xuyên thẳng rất xa', en: 'long pierce', icon: '➶' },
  nova: { vi: 'nổ vòng quanh thân', en: 'ring around self', icon: '💫' },
  spin: { vi: 'xoay nhiều đòn', en: 'multi-hit spin', icon: '🌀' },
  burst: { vi: 'nổ tại điểm nhắm', en: 'blast at aim', icon: '💥' },
  slam: { vi: 'nhảy tới đập xuống', en: 'leap and slam', icon: '⤵️' },
  shadow: { vi: 'lướt ra sau lưng địch', en: 'strike from behind', icon: '👤' },
  chain: { vi: 'nảy giữa 3 địch', en: 'chains 3 foes', icon: '⚡' },
  dash: { vi: 'lướt chém xuyên qua địch', en: 'dash through foes', icon: '💨' },
  return: { vi: 'giật về chỗ cũ, trúng địch trên đường', en: 'snap back through foes', icon: '↩️' },
  field: { vi: 'vùng gây sát thương liên tục', en: 'lingering area', icon: '⭕' },
  boomerang: { vi: 'bay ra rồi quay về, trúng 2 lượt', en: 'flies out and back, hits twice', icon: '🔄' },
  hook: { vi: 'móc kéo tướng địch lại', en: 'hooks a foe in', icon: '🧲' },
  ricochet: { vi: 'nảy qua từng kẻ địch', en: 'bounces from foe to foe', icon: '🔀' },
  echo: { vi: 'mọi kẻ đã lướt qua đều bị chém', en: 'cuts everyone you passed', icon: '🎼' },
  swap: { vi: 'đổi chỗ với địch', en: 'trades places with a foe', icon: '🔄' },
  guard: { vi: 'đỡ một đòn, phản đòn mạnh gấp rưỡi', en: 'blocks one blow, the answer hits half again as hard', icon: '🛡️' },
};
const CC_TEXT: Record<FollowCc, { vi: string; en: string }> = {
  airborne: { vi: 'hất tung', en: 'knock-up' },
  stun: { vi: 'choáng', en: 'stun' },
  slow: { vi: 'làm chậm', en: 'slow' },
  root: { vi: 'trói chân', en: 'root' },
  knockback: { vi: 'đẩy lùi', en: 'knockback' },
  pull: { vi: 'kéo về', en: 'pull' },
  silence: { vi: 'câm lặng', en: 'silence' },
  burn: { vi: 'thiêu đốt', en: 'burn' },
};

export const followKindIcon = (k: FollowKind) => KIND_TEXT[k].icon;

/** What one step does, without how it is triggered. */
export function followEffects(s: FollowUpSpec, en: boolean): string {
  const k = KIND_TEXT[s.kind];
  const parts = [`${k.icon} ${en ? k.en : k.vi}`];
  if (s.dmg > 0) parts.push(`${Math.round(s.dmg * s.hits * 100)}%${s.hits > 1 ? ` (${s.hits}×)` : ''}`);
  if (s.cc) parts.push(en ? CC_TEXT[s.cc].en : CC_TEXT[s.cc].vi);
  if (s.exec) parts.push(en ? `+${s.exec}% missing HP` : `+${s.exec}% máu đã mất`);
  if (s.heal) parts.push(en ? `heal ${s.heal}%` : `hồi ${s.heal}%`);
  if (s.shield) parts.push(en ? `shield ${s.shield}%` : `khiên ${s.shield}%`);
  if (s.charges > 1) parts.push(en ? `${s.charges} charges` : `${s.charges} lần`);
  if (s.refresh) parts.push(en ? '+1 charge on hitting a hero or monster, all back on a kill' : 'trúng tướng/quái: thêm 1 lần, hạ gục: hồi đủ');
  if (s.jungle) parts.push(en ? `monsters: +${Math.round(s.jungle.dmg * 100 - 100)}% damage, heal ${s.jungle.heal}%` : `quái rừng: +${Math.round(s.jungle.dmg * 100 - 100)}% sát thương, hồi ${s.jungle.heal}%`);
  return parts.join(' · ');
}

export function followGuide(s: FollowUpSpec, en: boolean, band?: FollowBand): string {
  if (s.recast) {
    const key = band ?? (en ? 'the key' : 'phím đó');
    return chainSteps(s).map((x, i) => `${i ? (en ? 'then again' : 'bấm nữa') : (en ? `Press ${key} again` : `Bấm lại ${key}`)} → ${en ? x.en : x.vi}: ${followEffects(x, en)}`).join(' ⟶ ');
  }
  const combos = band && band !== 'R' && s.from ? s.from.map((v) => variantKeyLabel(band, v)).join('/') + ' · ' : '';
  const head = band === 'R'
    ? (en ? `After R (${s.windowSec}s): basic attacks → ${s.en}` : `Sau R (${s.windowSec}s): đánh thường → ${s.vi}`)
    : en ? `${s.on === 'hit' ? 'On hit' : 'After cast'}: next click → ${s.en}` : `${s.on === 'hit' ? 'Trúng chiêu' : 'Sau khi dùng'}: click chuột → ${s.vi}`;
  return combos + head + ' · ' + followEffects(s, en);
}
