import type { CustomSkillSpec } from './customSkillsCatalog';
import type { FighterId } from './economyCatalog';

export const MOUSE_LIMIT = 6;
export const MOUSE_CHAIN_GAP_MS = 480;
export type MouseAttack = 'MouseLeft' | 'MouseRight';
export function mouseRouteKey(left: number, right: number) {
  return [...Array(left).fill('MouseLeft'), ...Array(right).fill('MouseRight')].join('+');
}

export function mouseSequenceLabel(key: string, en = true) {
  key = key.replace(/([UQE])(?:\+\1)+/g, run => run[0] + '×' + run.split('+').length);
  return key.replace(/(?:MouseLeft(?:\+MouseLeft)*|MouseRight(?:\+MouseRight)*)/g, run => {
    const count = run.split('+').length;
    const button = run.startsWith('MouseLeft') ? (en ? 'L' : 'Trái') : (en ? 'R' : 'Phải');
    return count === 1 ? button : button + '×' + count;
  }).replaceAll('+', ' → ');
}

// Each row sets the opener and attack geometry. Columns control the finishing action.
const openers = [
  ['Gió Lốc', 'Gale', '#38bdf8', 'rankyaku_tempest'],
  ['Song Ảnh', 'Twin Echo', '#2dd4bf', 'rokushiki_shigan_blitz'],
  ['Tam Nguyệt', 'Triple Moon', '#a78bfa', 'dragon_slash_vortex'],
  ['Hồng Liên', 'Red Lotus', '#fb7185', 'red_hawk_meteor'],
  ['Tinh Vân', 'Nebula', '#818cf8', 'galaxy_impact_dome'],
  ['Thiên Hải', 'Skysea', '#fbbf24', 'quake_sea_shatter'],
] as const;
const finishes = [
  ['Xuyên Tâm', 'Pierce', 'Đâm thẳng', 'Thrust', 11, 3, 14],
  ['Tảo Phong', 'Sweep', 'Quét rộng', 'Wide sweep', 8, 7, 19],
  ['Thăng Long', 'Rise', 'Hất tung', 'Launcher', 9, 4, 12],
  ['Liên Hoàn', 'Barrage', 'Liên kích', 'Flurry', 10, 5, 16],
  ['Liệt Địa', 'Fault', 'Đập phá giáp', 'Guard smash', 9, 8, 24],
  ['Phá Thiên', 'Rift', 'Phá giáp và đẩy lùi', 'Break and repel', 12, 7, 32],
] as const;

export type MouseRoute = { left: number; right: number; key: string; mixedId?: string; family?: number };
export const MOUSE_SKILLS = openers.flatMap(([prefix, prefixEn, accentHex, vfxArchetype], i) =>
  finishes.map(([suffix, suffixEn, effect, effectEn, range, radius, force], j): CustomSkillSpec & {route: MouseRoute} => {
    const left = i + 1, right = j + 1;
    const key = mouseRouteKey(left, right);
    const power = i + j;
    return {
      id: 'mouse_chain_' + left + '_' + right, route: { left, right, key },
      name: prefix + ' · ' + suffix, nameEn: prefixEn + ' · ' + suffixEn,
      description: mouseSequenceLabel(key, false) + ' · ' + effect + '. Tự mở cho mọi tướng.',
      descriptionEn: mouseSequenceLabel(key) + ' · ' + effectEn + '. Active on all heroes.',
      category: 'ROKUSHIKI', rarity: power >= 9 ? 'MYTHIC' : power >= 6 ? 'LEGENDARY' : power >= 3 ? 'EPIC' : 'RARE',
      goldPrice: 850 + power * 210, diamondPrice: 40 + power * 9,
      damage: 155 + 12 * i + 9 * j, hits: left===6 && right===6 ? 6 : Math.min(6, 1 + Math.ceil(left / 2) + (right === 4 ? 3 : right === 6 ? 1 : 0)),
      range: range + i * 0.4, aoeRadius: radius + i * 0.35, knockback: force + i,
      cd: (34 + 3 * i + 2 * j) / 10, rageCost: 0, guardBreak: right >= 5,
      accentHex, secondaryHex: openers[j][2], vfxArchetype,
    };
  })
);

type Style = 'blade' | 'fist' | 'kick' | 'tide' | 'shot' | 'crush' | 'spiral';
// Personal trail colour, fighting style and lead angle. The current form supplies the other colour.
export const HERO_STROKES: Record<FighterId, readonly [Style, number, number]> = {
  luffy: ['fist', 0xff946b, 0.17], luffy_post_ts: ['fist', 0xff385a, 0.36],
  zoro: ['blade', 0x66ffad, 0.57], zoro_pre_ts: ['blade', 0xafff67, -0.41],
  sanji: ['kick', 0x66eeff, -0.62], sanji_pre_ts: ['kick', 0xff872c, 0.43],
  nami_pre_ts: ['spiral', 0xffdb72, 0.28], nami_storm: ['spiral', 0x7eeaff, -0.42],
  usopp_sogeking: ['shot', 0xffbc58, 0.32], usopp_snipe: ['shot', 0xabff76, -0.25],
  chopper_pre_ts: ['fist', 0xff90be, -0.49], chopper_monster: ['crush', 0xffad64, 0.18],
  robin_pre_ts: ['spiral', 0xd7a2ff, -0.68], robin_bloom: ['spiral', 0xff77bb, 0.52],
  franky_pre_ts: ['shot', 0x4bdbff, 0.13], franky_cyborg: ['shot', 0x3cffff, -0.52],
  brook_pre_ts: ['blade', 0xc7edff, 0.26], brook_soul: ['blade', 0x71ffec, -0.72],
  jinbe_tide: ['tide', 0x2cafff, 0.23], boa_empress: ['kick', 0xff7aca, 0.77],
  smoker_white: ['spiral', 0xd7f6ff, 0.14], law_surgeon: ['blade', 0x64ceff, -0.16],
  ace_flame: ['fist', 0xff8226, 0.63], enel_god: ['shot', 0xb1eaff, 0.61],
  magellan_venom: ['tide', 0xc758ff, -0.57], marco_phoenix: ['kick', 0x2ddcff, -0.32],
  doflamingo_string: ['spiral', 0xff8dc4, -0.19], kizaru_light: ['kick', 0xffec70, 0.15],
  akainu_magma: ['fist', 0xff451f, -0.28], aokiji_frost: ['tide', 0xa3f4ff, 0.57],
  katakuri_mochi: ['fist', 0xee689f, -0.74], fujitora_gravity: ['blade', 0xb879ff, 0.82],
  kaido: ['crush', 0xb168ff, -0.55], bigmom_soul: ['blade', 0xff869c, 0.38],
  lucci_cp0: ['fist', 0xffcf73, 0.83], loki_elbaf: ['crush', 0xdb85ff, 0.73],
  sengoku_buddha: ['crush', 0xffdd70, 0.42], shanks_crimson: ['blade', 0xff2f50, -0.52],
  garp_fist: ['fist', 0x7cc9ff, -0.12], whitebeard_quake: ['crush', 0x9bfcff, -0.29],
  blackbeard_dark: ['tide', 0x8f68ff, -0.32], rayleigh_dark: ['blade', 0xffc857, 0.08],
  roger_king: ['blade', 0xb4001e, -0.85],
};

// Each digit selects a stance in the hero's six-motion bank. The interval is in ms.
type ChainScore = readonly [vi: string, en: string, stances: string, interval: number];
export const HERO_CHAINS: Record<FighterId, ChainScore> = {
  luffy: ['Quyền Lò Xo', 'Spring Fist', '123465', 98],
  luffy_post_ts: ['Quyền Phản Lực', 'Jet Fist', '462135', 83],
  zoro: ['Tam Phong', 'Triple Gale', '325416', 91],
  zoro_pre_ts: ['Song Nguyệt', 'Twin Moons', '216354', 102],
  sanji: ['Cước Lam Hỏa', 'Bluefire Kick', '425361', 84],
  sanji_pre_ts: ['Cước Xích Diệm', 'Ember Kick', '241536', 96],
  nami_pre_ts: ['Phong Vũ', 'Rain Dance', '231654', 107],
  nami_storm: ['Lôi Vân', 'Storm Cloud', '634215', 90],
  usopp_sogeking: ['Pháo Hỏa Tinh', 'Star Shot', '152436', 101],
  usopp_snipe: ['Tiễn Gai', 'Thorn Volley', '416325', 89],
  chopper_pre_ts: ['Song Giác', 'Twin Horn', '312654', 95],
  chopper_monster: ['Cự Chưởng', 'Titan Palm', '543261', 118],
  robin_pre_ts: ['Liên Hoa', 'Lotus Bloom', '326154', 106],
  robin_bloom: ['Dạ Lan', 'Night Orchid', '463521', 92],
  franky_pre_ts: ['Thiết Pháo', 'Iron Cannon', '521463', 109],
  franky_cyborg: ['Quang Pháo', 'Prism Cannon', '651342', 97],
  brook_pre_ts: ['Kiếm Vũ', 'Blade Waltz', '146235', 93],
  brook_soul: ['Hàn Âm', 'Frost Chord', '614253', 82],
  jinbe_tide: ['Hải Lưu', 'Riptide', '215346', 104],
  boa_empress: ['Vũ Xà', 'Viper Dance', '354126', 87],
  smoker_white: ['Bạch Vụ', 'White Mist', '134562', 99],
  law_surgeon: ['Đoạn Không', 'Void Cut', '162543', 85],
  ace_flame: ['Hỏa Tâm', 'Fire Heart', '614325', 92],
  enel_god: ['Lôi Tiễn', 'Thunderbolt', '361425', 81],
  magellan_venom: ['Độc Triều', 'Venom Tide', '345216', 112],
  marco_phoenix: ['Vũ Viêm', 'Flame Wing', '512643', 89],
  doflamingo_string: ['Tơ Hồng', 'Rose Thread', '412365', 86],
  kizaru_light: ['Quang Cước', 'Flash Kick', '641253', 80],
  akainu_magma: ['Dung Nham', 'Lava Core', '536142', 115],
  aokiji_frost: ['Băng Tinh', 'Ice Prism', '652134', 103],
  katakuri_mochi: ['Quyền Xoắn', 'Coil Fist', '243516', 88],
  fujitora_gravity: ['Trọng Kiếm', 'Gravity Edge', '354612', 113],
  kaido: ['Lôi Chùy', 'Thunder Maul', '146523', 111],
  bigmom_soul: ['Hồn Đao', 'Soul Blade', '435261', 108],
  lucci_cp0: ['Báo Trảo', 'Feral Claw', '134625', 82],
  loki_elbaf: ['Búa Giông', 'Storm Hammer', '415632', 114],
  sengoku_buddha: ['Kim Chưởng', 'Golden Palm', '632541', 110],
  shanks_crimson: ['Xích Kiếm', 'Crimson Edge', '561324', 88],
  garp_fist: ['Thiết Quyền', 'Iron Fist', '351462', 101],
  whitebeard_quake: ['Địa Chấn', 'Tremor', '564132', 120],
  blackbeard_dark: ['Ám Triều', 'Dark Tide', '436152', 116],
  rayleigh_dark: ['Minh Kiếm', 'Dusk Edge', '254163', 90],
  roger_king: ['Vương Kiếm', 'Regal Edge', '513246', 94],
};

// Each row is a different path through the fighter's stance bank. Reserve the
// chosen finisher so the preceding strike never duplicates the final pose.
const paths = ['012345','024153','054321','031425','042513','015243'];
export function chainBeat(id:FighterId,form:number,route:MouseRoute,beat:number,final:boolean,snake=false) {
  if(snake)form+=2;
  const family=(route.family??-1)+1;
  const bank=HERO_CHAINS[id][2];
  const path=paths[route.left-1];
  const finish=Number(bank[(route.right+route.left-2+family+form)%6])-1;
  let variant=finish;
  if(!final){
    const offset=(route.right+form+family+(family===6?1:0))%6;
    const step=family===2 || family===4 || family===6 ? -1 : 1;
    let n=beat%5;
    for(let i=0;i<6;i++){
      const index=(Number(path[(offset+step*i+6)%6])+route.left+family+form)%6;
      const stance=Number(bank[index])-1;
      if(stance===finish)continue;
      if(n--===0){variant=stance;break;}
    }
  }
  const side:1|-1=(beat+route.left+form+family)%2===0 ? -1 : 1;
  return {side,variant};
}

export function chainTiming(id: FighterId, route: MouseRoute, hits: number) {
  const score = HERO_CHAINS[id];
  const accent=route.family===undefined?0:[-6,3,-3,10,-8,5][route.family];
  const interval = Math.max(80, (score?.[3] ?? 100) + accent + (route.right === 4 ? -9 : route.right === 5 ? 7 : 0)) / 1000;
  const startup = interval + 0.01 * route.left;
  // Leave headroom for the last hit at 30 FPS.
  const active = Math.max(0.3, (hits - 1) * (interval + 0.021) + 0.1);
  return { interval, startup, active };
}

// Gameplay roster for the black-core lightning accent, independent of elemental electricity.
export const ROYAL_HAKI = new Set<string>([
  'luffy', 'luffy_post_ts', 'zoro', 'zoro_pre_ts', 'boa_empress', 'ace_flame',
  'doflamingo_string', 'katakuri_mochi', 'kaido', 'bigmom_soul', 'loki_elbaf',
  'sengoku_buddha', 'shanks_crimson', 'garp_fist', 'whitebeard_quake', 'rayleigh_dark', 'roger_king',
]);


// Tier N includes every combination in the N × N square for all mouse/key pairs.
export const MIXED_PACKS = [2,3,4,5,6].map((n): CustomSkillSpec => ({
  ...MOUSE_SKILLS[(n-1)*7], id: 'mixed_pack_' + n, route: undefined, packTier: n,
  name: 'Liên chiêu chuột + Q/E/U · ' + n + '×' + n,
  nameEn: 'Mouse + U/E chains · ' + n + '×' + n,
  description: 'Mở ' + (6*n*n) + ' chuỗi cho mọi tướng. Bấm trái hoặc phải 1–' + n + ' lần rồi bấm Q, E hoặc U 1–' + n + ' lần.',
  descriptionEn: 'Unlock ' + (6*n*n) + ' chains for every hero. Click either button then tap Q, E or U up to ' + n + ' times each.',
  goldPrice: (n-1)*1500, diamondPrice: (n-1)*65,
}));

export function mixedTier(ids: readonly string[] = []) {
  return MIXED_PACKS.reduce((level, p) => ids.includes(p.id) ? p.packTier! : level, 0);
}

// Keep the original four indices stable for saved packs and replays. Wire family 4 is mouse-only.
export const MIXED_PAIRS = ['LU','LE','RU','RE','LQ','RQ'] as const;
export const MIXED_SKILLS: (CustomSkillSpec & {route: MouseRoute})[] = MIXED_PAIRS.flatMap((pair, family) =>
  MOUSE_SKILLS.map(base => {
    const {left, right} = base.route;
    const id = 'mix_' + pair.toLowerCase() + '_' + left + '_' + right;
    const key = [...Array(left).fill(pair[0] === 'L' ? 'MouseLeft' : 'MouseRight'), ...Array(right).fill(pair[1])].join('+');
    const heavy = pair[0] === 'R';
    const wave = pair[1] === 'E';
    return {
      ...base, id, route: {left, right, key, family, mixedId:id},
      name: ['Phong','Ảnh','Lôi','Chấn','Song Kích','Thiên Giáng'][family] + ' · ' + base.name,
      nameEn: ['Wind','Shade','Bolt','Quake','Twin Strike','Skyfall'][family] + ' · ' + base.nameEn,
      hits: Math.min(7, base.hits + (heavy ? 0 : 1)),
      damage: base.damage + (heavy ? 14 : 0) + (wave ? 0 : 5),
      range: base.range + (wave ? 2 : 0), knockback: base.knockback + (heavy ? 4 : 0),
      description: mouseSequenceLabel(key,false) + ' · ' + finishes[right-1][2],
      descriptionEn: mouseSequenceLabel(key) + ' · ' + finishes[right-1][3],
      cd: (base.cd * 10 + family + 1) / 10, accentHex: ['#5eead4','#a78bfa','#facc15','#fb7185','#6ee7ff','#ff9655'][family],
    };
  })
);
export const mixedById = new Map(MIXED_SKILLS.map(skill => [skill.id,skill]));

// Keep the visual state below the combat relay's 24-character limit. Only known
// catalogue routes can be replayed, and hit events still carry their own skill ID.
export function mouseVisualState(route: MouseRoute) {
  const code = route.family === undefined ? 4 : route.family >= 4 ? route.family + 1 : route.family;
  return 'skillmc_' + code + route.left + route.right;
}
export const mouseVisuals = new Map([...MOUSE_SKILLS, ...MIXED_SKILLS].map(skill =>
  [mouseVisualState(skill.route), skill] as const
));

export function ownsMixed(id: string, owned?: readonly string[]) {
  const route = mixedById.get(id)?.route;
  return !!route && Math.max(route.left,route.right) <= mixedTier(owned);
}
