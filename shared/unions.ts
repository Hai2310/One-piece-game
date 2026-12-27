import type { FighterId } from './economyCatalog';
import type { CrowdControlSpec } from './crowdControl';
import type { UltimateShape, UltimateSpec } from './ultimateTargeting';

/**
 * The joint ultimate of the 5v5: three heroes of a team with full rage who stand side by side strike the same ground together.
 * All three have to agree; one of them, drawn by lot, chooses the ground. Each sends its own strength out in its own colour; the three meet above the ground and fall as one.
 */
export const UNION = {
  size: 3,
  rage: 300,
  /** All three have to be this far into the match. */
  level: 10,
  /** How close the partners have to stand to the one who calls. */
  near: 10,
  /** Once all three have agreed they may drift apart this far. */
  bond: 18,
  /** From how far a bot that is ready runs to a caller. */
  gather: 24,
  /** Seconds: the ground is marked, the first wave, the time between waves, the great blow. */
  warnAt: 0.8,
  first: 2.8,
  gap: 0.3,
  blow: 4.5,
  /** One hero's share: a third of it in the wave, the rest in the great blow. In whole Rs. */
  share: 1.4,
  /** Shield of the three while they gather, as a share of their health. */
  shield: 0.25,
  shieldSec: 4.8,
  cooldownSec: 75,
  /** How long a vote stands, and how long the one who was drawn has to choose the ground. */
  callMs: 8000,
  pickMs: 6000,
} as const;
/** `stage` of a cast that is a part of a joint ultimate. */
export const UNION_STAGE = 20;

const HOLD: CrowdControlSpec[] = [
  { kind: 'slow', durationMs: 1500, slowPct: 0.45 },
  { kind: 'pull', durationMs: 320, distanceM: 4.5, secondary: { kind: 'slow', durationMs: 900, slowPct: 0.35 } },
  { kind: 'stun', durationMs: 450 },
];
export const UNION_LIFT: CrowdControlSpec = { kind: 'airborne', durationMs: 950, liftHeightM: 3.4 };

/** How the three strengths fall together. */
export type UnionFinale = 'cross' | 'meteor' | 'beasts' | 'rays' | 'tempest' | 'rift' | 'king' | 'garden' | 'nova';
/** How the ground is chosen, and what is struck: what is drawn covers exactly this. */
export interface UnionGround { shape: UltimateShape; range: number; radius: number; vi: string; en: string }
const FALLS = ['cross', 'meteor', 'beasts', 'rays', 'tempest', 'rift', 'king', 'garden', 'nova'] as const;
export const UNION_GROUND: Record<UnionFinale, UnionGround> = {
  cross: { shape: 'line', range: 40, radius: 7.5, vi: 'Chém thẳng xuyên bản đồ', en: 'Cuts straight ahead' },
  rays: { shape: 'line', range: 50, radius: 5.5, vi: 'Chùm tia thẳng rất xa', en: 'Very long straight beam' },
  rift: { shape: 'line', range: 34, radius: 9, vi: 'Nứt đất theo đường thẳng', en: 'Splits the ground ahead' },
  beasts: { shape: 'cone', range: 32, radius: 17, vi: 'Lao theo hình quạt', en: 'Charges in a fan' },
  meteor: { shape: 'circle', range: 32, radius: 15, vi: 'Giáng từ trên trời', en: 'Falls from the sky' },
  nova: { shape: 'circle', range: 27, radius: 18, vi: 'Nổ trên không', en: 'Bursts in the air' },
  tempest: { shape: 'circle', range: 28, radius: 16, vi: 'Lốc xoáy hút vào', en: 'Whirlwind that pulls' },
  garden: { shape: 'circle', range: 30, radius: 16, vi: 'Nở rộ cả vùng', en: 'Blooms over a wide ground' },
  king: { shape: 'circle', range: 12, radius: 22, vi: 'Bùng nổ quanh cả nhóm', en: 'Erupts around the three' },
};

/** The same way of falling on the small ground of a duel (22 m from the middle to the border). */
export function duelGround(finale: UnionFinale): UnionGround {
  const g = UNION_GROUND[finale];
  return { ...g, range: Math.min(30, g.range), radius: g.shape === 'line' ? Math.max(4.6, 0.68 * g.radius) : 0.62 * g.radius };
}

/** The strike of partner `i`: its own wave, and its share of the great blow. */
export function unionSpec(i: number, finale: UnionFinale, { shape, range, radius }: UnionGround = UNION_GROUND[finale]): UltimateSpec {
  const windup = UNION.first + UNION.gap * i;
  return { shape, range, radius, ...(shape === 'circle' ? {} : { full: true }), motion: 'cast', theme: 'nova', windup, cooldownSec: 25,
    channel: { pulses: 2, interval: UNION.blow - windup }, cc: HOLD[i] ?? HOLD[0] };
}
/** The number a part of a joint ultimate travels under, and back: whose part of which one. */
export const unionStage = (i: number, finale: UnionFinale): number => UNION_STAGE + 3 * FALLS.indexOf(finale) + i;
export const unionOfStage = (stage: number): UltimateSpec => unionSpec((stage - UNION_STAGE) % 3, FALLS[Math.floor((stage - UNION_STAGE) / 3)] ?? 'nova');

export type UnionRole = 'fist' | 'kick' | 'blade' | 'beast' | 'ray' | 'steel' | 'flame' | 'bolt' | 'frost' | 'tide' | 'smoke' |
  'dark' | 'gravity' | 'quake' | 'thread' | 'king' | 'bloom' | 'soul' | 'sweet';
export type UnionBody = 'fist' | 'palm' | 'boot' | 'dragon' | 'hound' | 'tiger' | 'bird' | 'snake' | 'shark' | 'demon' | 'ring' | 'hoof';
/** What one form brings into it: its role, the shape its strength takes, and what it is called. */
export interface UnionPart { role: UnionRole; body: UnionBody; vi: string; en: string }
type Row = [role: UnionRole, body: UnionBody, vi: string, en: string];

const PARTS: Record<FighterId, Row[]> = {
  luffy: [['fist', 'fist', 'Mưa Đấm Cao Su', 'Rubber Fist Rain'], ['fist', 'fist', 'Hơi Nóng Thần Tốc', 'Steamrush'], ['fist', 'fist', 'Nắm Đấm Khổng Lồ', 'Giant Fist']],
  luffy_post_ts: [['fist', 'bird', 'Cánh Lửa Quyền', 'Emberwing Fist'], ['flame', 'bird', 'Song Dực Hỏa Quyền', 'Twin Emberwings'], ['fist', 'fist', 'Cự Quyền Thép', 'Great Iron Fist'], ['fist', 'fist', 'Quyền Nén Núi', 'Mountain Press'], ['fist', 'fist', 'Nhịp Bình Minh', 'Dawnbeat']],
  zoro: [['blade', 'tiger', 'Tam Kiếm Hổ', 'Three-Blade Tiger'], ['blade', 'demon', 'Cửu Ảnh Kiếm', 'Ninefold Shade'], ['blade', 'dragon', 'Kiếm Lục Diễm', 'Greenflame Blades']],
  zoro_pre_ts: [['blade', 'tiger', 'Tam Kiếm Đông Hải', 'East Blue Blades'], ['blade', 'bird', 'Khăn Đen Huyết Kiếm', 'Black Bandana Cut'], ['blade', 'demon', 'Chín Bóng Đêm', 'Nine Night Shades']],
  sanji: [['kick', 'boot', 'Cước Trăng Khuyết', 'Crescent Kick'], ['kick', 'boot', 'Cước Lửa Quỷ', 'Devil-Fire Kick'], ['kick', 'boot', 'Lam Hỏa Cước', 'Blue-Fire Kick']],
  sanji_pre_ts: [['kick', 'boot', 'Cước Đầu Bếp', "Cook's Kick"], ['kick', 'boot', 'Cước Lửa Đỏ', 'Red-Fire Kick']],
  nami_pre_ts: [['bolt', 'ring', 'Gậy Thời Tiết', 'Weather Staff'], ['bolt', 'ring', 'Sấm Gậy Thép', 'Staff Thunder']],
  nami_storm: [['bolt', 'ring', 'Mây Sấm', 'Thundercloud'], ['bolt', 'demon', 'Mây Giông Ngàn Tia', 'Thousandfold Storm']],
  usopp_sogeking: [['steel', 'bird', 'Đạn Thợ Ngắm', "Marksman's Shot"], ['flame', 'bird', 'Chim Lửa Ná Lớn', 'Great Sling Firebird']],
  usopp_snipe: [['bloom', 'hound', 'Rừng Cây Ăn Thịt', 'Man-Eating Grove'], ['bloom', 'hound', 'Hạt Giống Thần Nhãn', "Seer's Seed"]],
  chopper_pre_ts: [['bloom', 'hoof', 'Hoa Tuyết Hồng', 'Snow Blossoms'], ['bloom', 'hoof', 'Dấu Móng Hoa', 'Blossom Hoofprint'], ['beast', 'hoof', 'Quái Thú Mất Trí', 'Raging Monster']],
  chopper_monster: [['bloom', 'hoof', 'Võ Tuần Lộc', 'Reindeer Kung Fu'], ['beast', 'hoof', 'Sừng Giáp', 'Horned Guard'], ['beast', 'hoof', 'Cự Thú Tuần Lộc', 'Giant Reindeer']],
  robin_pre_ts: [['bloom', 'palm', 'Trăm Cánh Tay', 'Hundred Arms'], ['bloom', 'palm', 'Đôi Cánh Tay Hoa', 'Wings of Arms']],
  robin_bloom: [['bloom', 'palm', 'Vườn Tay Khổng Lồ', 'Garden of Giants'], ['bloom', 'demon', 'Nữ Quỷ Hoa', 'Flower Demoness']],
  franky_pre_ts: [['steel', 'fist', 'Pháo Gió', 'Wind Cannon'], ['steel', 'fist', 'Cola Quá Tải', 'Cola Overdrive']],
  franky_cyborg: [['steel', 'fist', 'Nắm Đấm Thép', 'Steel Fist'], ['ray', 'fist', 'Tia Cola', 'Cola Ray'], ['ray', 'fist', 'Pháo Đại Tướng', "General's Cannon"]],
  brook_pre_ts: [['blade', 'bird', 'Khúc Ru Kiếm', 'Sword Lullaby'], ['soul', 'bird', 'Ba Bước Lặng', 'Three Quiet Steps']],
  brook_soul: [['soul', 'bird', 'Kiếm Hồn Băng', 'Frost-Soul Blade'], ['soul', 'demon', 'Dạ Khúc Âm Giới', 'Underworld Nocturne']],
  jinbe_tide: [['tide', 'shark', 'Quyền Biển', 'Sea Fist'], ['tide', 'shark', 'Hải Lưu Võ Sư', "Master's Current"]],
  boa_empress: [['bloom', 'boot', 'Mê Tình Cước', 'Love-Struck Kick'], ['king', 'boot', 'Nữ Đế Uy', "Empress' Will"]],
  smoker_white: [['smoke', 'snake', 'Bạch Xà Khói', 'White Smoke Snake'], ['smoke', 'snake', 'Khói Thập Thủ', 'Jitte Smoke']],
  law_surgeon: [['blade', 'ring', 'Vòng Cắt Không Gian', 'Severed Space'], ['blade', 'ring', 'Không Gian Xé Đôi', 'Space Asunder']],
  ace_flame: [['flame', 'fist', 'Quyền Rực Cháy', 'Blazing Knuckle'], ['flame', 'ring', 'Vạn Đốm Lửa', 'Myriad Sparks'], ['flame', 'ring', 'Vầng Dương Đỏ', 'Scarlet Sun']],
  enel_god: [['bolt', 'bird', 'Lôi Điểu', 'Thunderbird'], ['bolt', 'dragon', 'Lôi Long', 'Thunder Dragon'], ['bolt', 'demon', 'Lôi Đế Khổng Lồ', 'Giant Thunder God']],
  magellan_venom: [['beast', 'dragon', 'Độc Long Ba Đầu', 'Three-Headed Venom'], ['dark', 'demon', 'Độc Quỷ Địa Ngục', 'Venom Demon']],
  marco_phoenix: [['flame', 'bird', 'Lửa Xanh', 'Blue Fire'], ['beast', 'bird', 'Cánh Phượng', 'Phoenix Wing'], ['beast', 'bird', 'Phượng Hoàng Bất Tử', 'Undying Phoenix']],
  doflamingo_string: [['thread', 'palm', 'Tơ Quá Nhiệt', 'Overheated Thread'], ['thread', 'palm', 'Lưới Tơ Trời', 'Skythread Net'], ['thread', 'palm', 'Tơ Trắng Xuyên Thành', 'White Threadstorm']],
  kizaru_light: [['ray', 'boot', 'Mưa Ánh Sáng', 'Rain of Light'], ['ray', 'boot', 'Cước Quang Tốc', 'Light-Speed Kick']],
  akainu_magma: [['flame', 'fist', 'Quyền Dung Nham', 'Magma Fist'], ['flame', 'hound', 'Nanh Dung Nham', 'Magma Fang']],
  aokiji_frost: [['frost', 'bird', 'Cánh Băng', 'Frostwing'], ['frost', 'bird', 'Đông Thiên Lý', 'Thousand-Mile Frost']],
  katakuri_mochi: [['sweet', 'fist', 'Đinh Ba Mochi', 'Mochi Trident'], ['sweet', 'ring', 'Vòng Nếp Xoáy', 'Whirling Rings'], ['fist', 'fist', 'Mochi Hắc Cứng', 'Hardened Mochi']],
  fujitora_gravity: [['gravity', 'tiger', 'Trọng Lực Hổ', 'Gravity Tiger'], ['gravity', 'ring', 'Mưa Vẫn Thạch', 'Meteor Rain'], ['gravity', 'ring', 'Sao Trời Rơi', 'Falling Star']],
  kaido: [['king', 'dragon', 'Chùy Lôi Bá Vương', "Conqueror's Club"], ['beast', 'dragon', 'Thanh Long', 'Azure Dragon'], ['king', 'dragon', 'Long Nhân Bá Khí', 'Dragonkin Haki'], ['beast', 'dragon', 'Hỏa Long', 'Flame Dragon']],
  bigmom_soul: [['soul', 'demon', 'Kiếm Hồn Mẹ', "Mother's Soul Blade"], ['soul', 'demon', 'Mặt Trời Và Mây', 'Sun and Cloud']],
  lucci_cp0: [['fist', 'palm', 'Chỉ Phá Không', 'Voidpiercer'], ['beast', 'tiger', 'Vuốt Báo', 'Leopard Claw'], ['beast', 'tiger', 'Báo Lửa Đen', 'Black-Fire Leopard']],
  loki_elbaf: [['bolt', 'ring', 'Búa Sấm', 'Thunder Hammer'], ['bolt', 'ring', 'Búa Phá Xiềng', 'Unchained Hammer'], ['beast', 'dragon', 'Cánh Hắc Long', 'Black Dragon Wings'], ['beast', 'dragon', 'Hắc Long Nuốt Trời', 'Sky-Eating Dragon']],
  sengoku_buddha: [['fist', 'palm', 'Chưởng Vàng', 'Golden Palm'], ['fist', 'palm', 'Đại Phật Chưởng', 'Great Buddha Palm']],
  shanks_crimson: [['king', 'bird', 'Kiếm Tóc Đỏ', 'Red-Hair Blade'], ['king', 'bird', 'Bá Khí Đỏ', 'Crimson Will']],
  garp_fist: [['fist', 'fist', 'Quyền Ngân Hà', 'Galaxy Fist'], ['fist', 'fist', 'Quyền Anh Hùng', "Hero's Fist"]],
  whitebeard_quake: [['quake', 'fist', 'Chấn Đao', 'Quake Glaive'], ['quake', 'fist', 'Hải Chấn Đôi', 'Twin Seaquake'], ['quake', 'fist', 'Nứt Trời', 'Sky Crack']],
  blackbeard_dark: [['dark', 'palm', 'Hố Đen', 'Black Hole'], ['dark', 'palm', 'Bóng Tối Chấn Động', 'Quaking Dark']],
  rayleigh_dark: [['blade', 'bird', 'Kiếm Vua Bóng Tối', "Dark King's Blade"], ['king', 'bird', 'Bá Khí Cánh Tay Phải', "Right Hand's Will"]],
  roger_king: [['king', 'dragon', 'Nhất Kiếm Khai Thiên', 'Skyopening Cut'], ['king', 'dragon', 'Vua Hải Tặc', 'Pirate King']],
};

const PLAIN: Row = ['fist', 'fist', 'Tuyệt Kỹ', 'Final Art'];
const SNAKE: Row = ['fist', 'fist', 'Quyền Vuông Haki', 'Square Haki Fist'];
export function unionPart(id: FighterId, form: number, snake = false): UnionPart {
  const row = PARTS[id], [role, body, vi, en] = snake && id === 'luffy_post_ts' && form === 3 ? SNAKE : row?.[Math.min(row.length - 1, Math.max(0, form))] ?? PLAIN;
  return { role, body, vi, en };
}

/** Which way of falling together a role leads to. */
const FAMILY: Record<UnionRole, UnionFinale> = {
  blade: 'cross', fist: 'meteor', kick: 'meteor', beast: 'beasts', ray: 'rays', steel: 'rays', flame: 'tempest', bolt: 'tempest', frost: 'tempest',
  tide: 'tempest', smoke: 'tempest', dark: 'rift', gravity: 'rift', quake: 'rift', thread: 'rift', king: 'king', bloom: 'garden', soul: 'garden', sweet: 'garden',
};
const FINALES: Record<UnionFinale, [vi: string, en: string]> = {
  cross: ['Tam Kiếm Giao Trảm', 'Threefold Crosscut'],
  meteor: ['Thiên Quyền Giáng Thế', 'Heavenfall Fist'],
  beasts: ['Tam Thú Cuồng Vũ', 'Dance of Three Beasts'],
  rays: ['Tam Quang Xuyên Thiên', 'Three Skypiercing Rays'],
  tempest: ['Tam Nguyên Cuồng Phong', 'Three-Element Tempest'],
  rift: ['Thiên Địa Nứt Vỡ', 'Heaven and Earth Asunder'],
  king: ['Bá Vương Hợp Uy', 'Concord of Kings'],
  garden: ['Vạn Hoa Dạ Yến', 'Feast of Ten Thousand Blooms'],
  nova: ['Tam Tinh Hợp Nhất', 'Three Stars as One'],
};

export interface UnionMember { id: FighterId; form: number; snake?: boolean }
/** The person behind a hero, before and after the two years. */
const person = (id: FighterId): string => id.split('_')[0];
/** Trios that belong together have a joint art of their own. */
const BONDS: [who: string, finale: UnionFinale, vi: string, en: string][] = [
  ['luffy zoro sanji', 'nova', 'Tam Trụ Mũ Rơm', 'Straw Hat Trinity'],
  ['chopper nami usopp', 'tempest', 'Bộ Ba Nhát Gan Nổi Giận', 'Timid Trio Unleashed'],
  ['brook franky robin', 'garden', 'Dạ Khúc Người Lớn', "Grown-Ups' Nocturne"],
  ['law luffy zoro', 'cross', 'Liên Minh Thế Hệ Mới', 'Pact of the New Age'],
  ['akainu aokiji kizaru', 'tempest', 'Phán Quyết Ba Đô Đốc', "Three Admirals' Verdict"],
  ['aokiji garp sengoku', 'meteor', 'Chính Nghĩa Vàng Son', 'Golden Age Justice'],
  ['ace marco whitebeard', 'rift', 'Cha Và Các Con', 'Father and Sons'],
  ['ace garp luffy', 'meteor', 'Gia Đình Chữ D', 'Family of D'],
  ['ace luffy whitebeard', 'rift', 'Trận Chiến Thượng Đỉnh', 'Battle at the Summit'],
  ['rayleigh roger shanks', 'king', 'Con Tàu Của Vua', "The King's Ship"],
  ['garp roger whitebeard', 'king', 'Huyền Thoại Một Thời', 'Legends of an Era'],
  ['luffy roger shanks', 'king', 'Chiếc Mũ Truyền Đời', 'The Inherited Hat'],
  ['bigmom blackbeard kaido', 'rift', 'Yến Tiệc Tứ Hoàng', "Emperors' Banquet"],
  ['bigmom kaido shanks', 'king', 'Tam Hoàng Phá Trời', 'Three Emperors Break the Sky'],
  ['boa jinbe luffy', 'tempest', 'Đại Vượt Ngục', 'The Great Escape'],
  ['boa doflamingo jinbe', 'garden', 'Thất Vũ Xuất Trận', "Warlords' Muster"],
  ['rayleigh shanks zoro', 'cross', 'Ba Đường Kiếm Tối Thượng', 'Three Supreme Blades'],
  ['brook law zoro', 'cross', 'Hội Kiếm Khách', "Swordsmen's Circle"],
  ['kaido loki luffy', 'beasts', 'Rồng, Búa Và Mặt Trời', 'Dragon, Hammer and Sun'],
  ['kaido loki magellan', 'beasts', 'Tam Long Diệt Thế', "Three Dragons' End"],
  ['enel loki nami', 'tempest', 'Thiên Lôi Hội Tụ', 'Gathering of Thunder'],
  ['ace marco sanji', 'tempest', 'Lửa Ba Màu', 'Tricolour Fire'],
  ['fujitora lucci smoker', 'rift', 'Lưới Trời Chính Phủ', "The Government's Net"],
  ['blackbeard doflamingo magellan', 'rift', 'Vực Thẳm Tầng Sáu', 'Sixth-Level Abyss'],
  ['doflamingo fujitora law', 'rift', 'Vương Quốc Rung Chuyển', 'A Kingdom Shaken'],
  ['bigmom katakuri luffy', 'garden', 'Tiệc Trà Vỡ Gương', 'Tea Party of Broken Mirrors'],
];
const bonds = new Map(BONDS.map((row) => [row[0].split(' ').sort().join(' '), row]));

export interface UnionArt { finale: UnionFinale; vi: string; en: string; bond: boolean }
export function unionArt(members: readonly UnionMember[]): UnionArt {
  const own = bonds.get(members.map((m) => person(m.id)).sort().join(' '));
  if (own) return { finale: own[1], vi: own[2], en: own[3], bond: true };
  const count = new Map<UnionFinale, number>();
  for (const m of members) { const f = FAMILY[unionPart(m.id, m.form, m.snake).role]; count.set(f, (count.get(f) ?? 0) + 1); }
  const [finale, n] = [...count].sort((a, b) => b[1] - a[1])[0] ?? ['nova', 0], kind = n >= 2 ? finale : 'nova';
  return { finale: kind, vi: FINALES[kind][0], en: FINALES[kind][1], bond: false };
}

/** What everybody is told when three heroes strike together. */
export interface UnionNet {
  members: { uid: string; id: FighterId; form: number; snake?: boolean; name: string }[];
  /** When it was cast, by the server's clock. The event's own x and z are where it was aimed; from here it sets out. */
  started: number;
  fromX: number;
  fromZ: number;
}
