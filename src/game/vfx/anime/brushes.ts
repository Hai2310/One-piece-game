import type { FighterId } from '../../../../shared/economyCatalog';
import { Stroke, type StrokeKind } from './arcs';
import { Mark, type MarkKind } from './ground';
import { rampOf, type Ramp, type RampName } from './ramps';
import { Shell, type ShellKind } from './shells';
import { Stuff, type StuffKind } from './solids';
import { Matter, type MatterKind } from './spirits';

export type Tone = RampName | Ramp;
/** How a blow of this hero bursts. */
export type Boom = 'fire' | 'magma' | 'ice' | 'water' | 'light' | 'volt' | 'smoke' | 'cut' | 'quake' | 'dark' | 'venom' | 'petal' | 'love' |
  'rubber' | 'nika' | 'gold' | 'mochi' | 'gravity' | 'thread' | 'leaf' | 'metal' | 'soul' | 'galaxy' | 'haki' | 'claw' | 'rainbow';

/** The material a hero's moves are drawn with. */
export interface Brush {
  boom: Boom;
  /** Body of the move, its sparks and what hangs in the air afterwards. */
  tone: Tone; spark: Tone; smoke: Tone;
  stroke: StrokeKind;
  matter: MatterKind;
  /** Colour of spirits, when it is not that of the move. */
  skin?: Tone;
  eyes?: Tone;
  wall: ShellKind;
  mark: MarkKind;
  solid?: [StuffKind, Tone];
  /** Lightning that plays around the heavy blows. */
  volt?: Tone;
  /** The hottest part of a breath or a ray, when it is not the colour of the sparks. */
  core?: Tone;
}

const b = (boom: Boom, tone: Tone, spark: Tone, smoke: Tone, stroke: StrokeKind, matter: MatterKind, wall: ShellKind, mark: MarkKind, more: Partial<Brush> = {}): Brush =>
  ({ boom, tone, spark, smoke, stroke, matter, wall, mark, ...more });

const ROCK: [StuffKind, Tone] = [Stuff.Rock, 'stone'];
export const Kinds = {
  fire: b('fire', 'fire', 'sun', 'soot', Stroke.Flame, Matter.Flame, Shell.Flame, Mark.Burn, { eyes: 'light' }),
  firefly: b('fire', 'fire', 'firefly', 'soot', Stroke.Flame, Matter.Flame, Shell.Flame, Mark.Burn, { eyes: 'light' }),
  sun: b('fire', 'sun', 'light', 'soot', Stroke.Flame, Matter.Flame, Shell.Flame, Mark.Burn, { eyes: 'light', solid: [Stuff.Lava, 'magma'] }),
  ifrit: b('fire', 'ifrit', 'volt', 'steam', Stroke.Flame, Matter.Flame, Shell.Flame, Mark.Burn, { eyes: 'light' }),
  phoenix: b('fire', 'phoenix', 'light', 'steam', Stroke.Flame, Matter.Flame, Shell.Flame, Mark.Glow, { eyes: 'light' }),
  magma: b('magma', 'magma', 'sun', 'soot', Stroke.Flame, Matter.Lava, Shell.Flame, Mark.Lava, { eyes: 'light', solid: [Stuff.Lava, 'magma'] }),
  ice: b('ice', 'ice', 'frost', 'frost', Stroke.Blade, Matter.Ice, Shell.Smoke, Mark.Ice, { eyes: 'volt', solid: [Stuff.Ice, 'ice'] }),
  water: b('water', 'water', 'water', 'steam', Stroke.Water, Matter.Water, Shell.Water, Mark.Pool, { eyes: 'light' }),
  light: b('light', 'light', 'light', 'light', Stroke.Blade, Matter.Ghost, Shell.Light, Mark.Glow, { eyes: 'light' }),
  volt: b('volt', 'volt', 'volt', 'storm', Stroke.Volt, Matter.Ghost, Shell.Volt, Mark.Burn, { eyes: 'light', volt: 'volt' }),
  /** Blue lightning with yellow sparks: a god on his drums. */
  thunder: b('volt', 'volt', 'goldvolt', 'storm', Stroke.Volt, Matter.Ghost, Shell.Volt, Mark.Burn, { eyes: 'light', volt: 'volt' }),
  /** The hammer's lightning: violet, with gold in it. */
  hammer: b('volt', 'violetvolt', 'goldvolt', 'storm', Stroke.Volt, Matter.Ghost, Shell.Volt, Mark.Rift, { eyes: 'light', volt: 'violetvolt', solid: ROCK }),
  goldvolt: b('volt', 'goldvolt', 'volt', 'storm', Stroke.Volt, Matter.Ghost, Shell.Volt, Mark.Burn, { eyes: 'light', volt: 'goldvolt' }),
  nightvolt: b('volt', 'night', 'goldvolt', 'storm', Stroke.Volt, Matter.Flesh, Shell.Volt, Mark.Rift, { eyes: 'light', volt: 'goldvolt', solid: ROCK }),
  smoke: b('smoke', 'whitesmoke', 'steel', 'whitesmoke', Stroke.Ink, Matter.Smoke, Shell.Smoke, Mark.Dust, { eyes: 'laser' }),
  blade: b('cut', 'steel', 'steel', 'dust', Stroke.Blade, Matter.Ghost, Shell.Gale, Mark.Scar, { eyes: 'light' }),
  emerald: b('cut', 'emerald', 'emerald', 'dust', Stroke.Blade, Matter.Ghost, Shell.Gale, Mark.Scar, { eyes: 'light' }),
  hell: b('cut', 'hell', 'emerald', 'soot', Stroke.Ink, Matter.Ghost, Shell.Gale, Mark.Scar, { eyes: 'haki', volt: 'haki' }),
  asura: b('cut', 'asura', 'asura', 'soot', Stroke.Ink, Matter.Ghost, Shell.Gale, Mark.Scar, { eyes: 'haki', volt: 'asura' }),
  saber: b('cut', 'saber', 'light', 'dust', Stroke.Blade, Matter.Ghost, Shell.Gale, Mark.Scar, { eyes: 'light', volt: 'haki' }),
  crimson: b('haki', 'crimson', 'crimson', 'soot', Stroke.Ink, Matter.Ghost, Shell.Skirt, Mark.Rift, { eyes: 'light', volt: 'haki', solid: ROCK }),
  quake: b('quake', 'quake', 'quake', 'dust', Stroke.Wind, Matter.Ghost, Shell.Glass, Mark.Rift, { eyes: 'light', solid: ROCK }),
  dark: b('dark', 'dark', 'gravity', 'soot', Stroke.Ink, Matter.Flesh, Shell.Smoke, Mark.Void, { skin: 'night', eyes: 'haki', volt: 'blackvolt', solid: ROCK }),
  venom: b('venom', 'venom', 'venom', 'orchid', Stroke.Water, Matter.Water, Shell.Water, Mark.Pool, { eyes: 'firefly' }),
  toxin: b('venom', 'toxin', 'toxin', 'pinksteam', Stroke.Water, Matter.Water, Shell.Water, Mark.Pool, { eyes: 'light' }),
  gravity: b('gravity', 'gravity', 'gravity', 'soot', Stroke.Ink, Matter.Ghost, Shell.Gale, Mark.Pull, { eyes: 'light', solid: ROCK }),
  love: b('love', 'love', 'love', 'pinksteam', Stroke.Blade, Matter.Ghost, Shell.Film, Mark.Glow, { eyes: 'light', solid: ROCK }),
  sakura: b('petal', 'sakura', 'sakura', 'pinksteam', Stroke.Wind, Matter.Flesh, Shell.Gale, Mark.Dust, { skin: 'fur', eyes: 'light' }),
  orchid: b('petal', 'orchid', 'orchid', 'pinksteam', Stroke.Wind, Matter.Flesh, Shell.Gale, Mark.Dust, { skin: 'skin', eyes: 'light' }),
  rubber: b('rubber', 'rubber', 'pop', 'steam', Stroke.Wind, Matter.Flesh, Shell.Skirt, Mark.Wave, { skin: 'skin', eyes: 'light', solid: ROCK }),
  gear2: b('rubber', 'rubber', 'pop', 'pinksteam', Stroke.Wind, Matter.Flesh, Shell.Skirt, Mark.Wave, { skin: 'skin', eyes: 'light', solid: ROCK }),
  redhawk: b('fire', 'fire', 'pop', 'pinksteam', Stroke.Flame, Matter.Flesh, Shell.Flame, Mark.Burn, { skin: 'iron', eyes: 'light', solid: ROCK }),
  gear4: b('rubber', 'crimson', 'fire', 'steam', Stroke.Flame, Matter.Flesh, Shell.Skirt, Mark.Rift, { skin: 'iron', eyes: 'light', volt: 'haki', solid: ROCK }),
  /** Arms hardened to black steel: everything they strike breaks in red and black. */
  mamba: b('haki', 'crimson', 'crimson', 'soot', Stroke.Ink, Matter.Flesh, Shell.Skirt, Mark.Rift, { skin: 'mamba', eyes: 'light', volt: 'haki', solid: ROCK }),
  nika: b('nika', 'royalWake', 'crimson', 'nika', Stroke.Ink, Matter.Flesh, Shell.Smoke, Mark.Dust, { skin: 'royalArmour', eyes: 'crimson', volt: 'king' }),
  gold: b('gold', 'gold', 'light', 'dust', Stroke.Blade, Matter.Metal, Shell.Light, Mark.Wave, { skin: 'gold', eyes: 'light', solid: ROCK }),
  galaxy: b('galaxy', 'galaxy', 'light', 'dust', Stroke.Ink, Matter.Flesh, Shell.Skirt, Mark.Rift, { skin: 'iron', eyes: 'light', volt: 'haki', solid: ROCK }),
  mochi: b('mochi', 'mochi', 'crimson', 'steam', Stroke.Ink, Matter.Flesh, Shell.Smoke, Mark.Dust, { skin: 'mochi', eyes: 'crimson' }),
  hakimochi: b('mochi', 'mochi', 'crimson', 'steam', Stroke.Ink, Matter.Flesh, Shell.Smoke, Mark.Rift, { skin: 'iron', eyes: 'crimson', volt: 'haki', solid: ROCK }),
  thread: b('thread', 'thread', 'love', 'pinksteam', Stroke.Claw, Matter.Ghost, Shell.Threads, Mark.Web, { eyes: 'light' }),
  leaf: b('leaf', 'leaf', 'pop', 'dust', Stroke.Wind, Matter.Ghost, Shell.Gale, Mark.Dust, { eyes: 'light', solid: [Stuff.Candy, 'leaf'] }),
  powder: b('metal', 'fire', 'pop', 'soot', Stroke.Wind, Matter.Metal, Shell.Skirt, Mark.Burn, { skin: 'steel', eyes: 'light', solid: ROCK }),
  metal: b('metal', 'laser', 'pop', 'soot', Stroke.Wind, Matter.Metal, Shell.Skirt, Mark.Burn, { skin: 'redmetal', eyes: 'laser', solid: [Stuff.Metal, 'steel'] }),
  laser: b('light', 'laser', 'laser', 'steam', Stroke.Volt, Matter.Metal, Shell.Light, Mark.Burn, { core: 'volt', skin: 'redmetal', eyes: 'laser', solid: [Stuff.Metal, 'steel'] }),
  soul: b('soul', 'soul', 'soul', 'frost', Stroke.Blade, Matter.Ghost, Shell.Film, Mark.Ice, { eyes: 'light', solid: [Stuff.Ice, 'ice'] }),
  room: b('cut', 'room', 'gamma', 'steam', Stroke.Blade, Matter.Ghost, Shell.Film, Mark.Glow, { eyes: 'light', volt: 'gamma' }),
  claw: b('claw', 'saber', 'steel', 'dust', Stroke.Claw, Matter.Ghost, Shell.Skirt, Mark.Rays, { eyes: 'light', solid: ROCK }),
  leopard: b('claw', 'saber', 'light', 'dust', Stroke.Claw, Matter.Flesh, Shell.Skirt, Mark.Scar, { skin: 'saber', eyes: 'crimson', solid: ROCK }),
  nightclaw: b('claw', 'asura', 'haki', 'soot', Stroke.Claw, Matter.Flame, Shell.Flame, Mark.Scar, { skin: 'dark', eyes: 'crimson', volt: 'haki', solid: ROCK }),
  bagua: b('volt', 'asura', 'crimson', 'soot', Stroke.Ink, Matter.Ghost, Shell.Volt, Mark.Rift, { eyes: 'light', volt: 'haki', solid: ROCK }),
  storm: b('volt', 'volt', 'wind', 'storm', Stroke.Wind, Matter.Ghost, Shell.Gale, Mark.Dust, { eyes: 'light', volt: 'volt' }),
  gale: b('smoke', 'wind', 'steel', 'whitesmoke', Stroke.Wind, Matter.Smoke, Shell.Gale, Mark.Dust, { eyes: 'light' }),
  windcut: b('cut', 'wind', 'volt', 'dust', Stroke.Wind, Matter.Ghost, Shell.Gale, Mark.Scar, { eyes: 'light' }),
  hoof: b('claw', 'rubber', 'pop', 'dust', Stroke.Wind, Matter.Flesh, Shell.Skirt, Mark.Rift, { skin: 'fur', eyes: 'crimson', solid: ROCK }),
  heel: b('rubber', 'saber', 'light', 'dust', Stroke.Wind, Matter.Flesh, Shell.Skirt, Mark.Wave, { skin: 'night', eyes: 'light', solid: ROCK }),
  king: b('haki', 'king', 'crimson', 'soot', Stroke.Ink, Matter.Ghost, Shell.Skirt, Mark.Rift, { eyes: 'light', volt: 'haki', solid: ROCK }),
  blackflame: b('fire', 'abyss', 'goldvolt', 'soot', Stroke.Flame, Matter.Flame, Shell.Flame, Mark.Burn, { eyes: 'light', core: 'gravity', volt: 'goldvolt', solid: ROCK }),
  misery: b('fire', 'love', 'sun', 'soot', Stroke.Flame, Matter.Flame, Shell.Flame, Mark.Burn, { eyes: 'light', volt: 'goldvolt', solid: ROCK }),
} satisfies Record<string, Brush>;
export type BrushName = keyof typeof Kinds;

/** Per hero one brush for each form (the last one also for all later forms). */
const HEROES: Record<FighterId, BrushName[]> = {
  luffy: ['rubber', 'gear2', 'rubber'], luffy_post_ts: ['rubber', 'gear2', 'rubber', 'gear4', 'nika'],
  zoro: ['emerald', 'asura', 'hell'], zoro_pre_ts: ['emerald', 'emerald', 'asura'],
  sanji: ['heel', 'fire', 'ifrit'], sanji_pre_ts: ['heel', 'fire'],
  nami_pre_ts: ['storm', 'storm'], nami_storm: ['volt', 'goldvolt'],
  usopp_sogeking: ['powder', 'powder'], usopp_snipe: ['leaf', 'leaf'],
  chopper_pre_ts: ['sakura', 'sakura', 'hoof'], chopper_monster: ['sakura', 'hoof', 'hoof'],
  robin_pre_ts: ['orchid', 'orchid'], robin_bloom: ['orchid', 'orchid'],
  franky_pre_ts: ['metal', 'metal'], franky_cyborg: ['metal', 'laser', 'metal'],
  brook_pre_ts: ['soul', 'soul'], brook_soul: ['soul', 'soul'],
  jinbe_tide: ['water', 'water'], boa_empress: ['love', 'love'], smoker_white: ['smoke', 'smoke'], law_surgeon: ['room', 'room'],
  ace_flame: ['fire', 'firefly', 'sun'], enel_god: ['thunder', 'volt', 'thunder'], magellan_venom: ['venom', 'toxin'],
  marco_phoenix: ['phoenix', 'phoenix', 'phoenix'], doflamingo_string: ['thread', 'thread', 'thread'], kizaru_light: ['light', 'light'],
  akainu_magma: ['magma', 'magma'], aokiji_frost: ['ice', 'ice'], katakuri_mochi: ['mochi', 'hakimochi', 'hakimochi'],
  fujitora_gravity: ['gravity', 'gravity', 'gravity'], kaido: ['bagua', 'fire', 'bagua', 'fire'], bigmom_soul: ['misery', 'misery'],
  lucci_cp0: ['claw', 'leopard', 'nightclaw'], loki_elbaf: ['hammer', 'nightvolt', 'nightvolt', 'nightvolt'],
  sengoku_buddha: ['gold', 'gold'], shanks_crimson: ['crimson', 'crimson'], garp_fist: ['galaxy', 'galaxy'],
  whitebeard_quake: ['quake', 'quake', 'quake'], blackbeard_dark: ['dark', 'dark'], rayleigh_dark: ['saber', 'saber'], roger_king: ['king', 'king'],
};
const dressed = new Map<string, Brush>();
/** `tint`: the outfit's own colour. It shows in the sparks; what the move is made of stays what this hero commands. */
export function brushOf(id: FighterId, form: number, tint?: number, snake = false): Brush {
  const row = HEROES[id], name: BrushName = snake && id === 'luffy_post_ts' && form === 3 ? 'mamba' : row ? row[Math.min(row.length - 1, Math.max(0, form))] : 'blade', own: Brush = Kinds[name];
  if (tint === undefined) return own;
  const key = name + tint;
  let b = dressed.get(key);
  if (!b) dressed.set(key, b = { ...own, spark: rampOf(tint) });
  return b;
}
