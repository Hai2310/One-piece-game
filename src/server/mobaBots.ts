import { BOT_LANE, BOT_REACH } from '../../shared/botReach.ts';
import { DRAFT_LANES } from '../../shared/draftLanes.ts';
import type { MobaSummonerSpellId } from '../../shared/protocol.ts';
import { UNION } from '../../shared/unions.ts';
import { phased } from '../../shared/ultimatePassives.ts';
import { escapeBossMove } from '../../shared/bossMoves.ts';
import { followSlot, readyFollowBand } from '../../shared/followUps.ts';
import { aimStep, CHARGE, stepReady, swapPartner, type StepUnit } from '../../shared/ultimateSteps.ts';
import { steerRate, botUltimatePoint, ultimateHits, ultimateSpec, ultimateCooldownSeconds, ultimateReach } from '../../shared/ultimateTargeting.ts';
import { finished, workshop, RIFT_WALK_SPEED } from '../../shared/mobaWorkshop.ts';
// AI chiến đấu cho bot [BOT] trong trận 5v5: dùng chiêu thức thật (attack, skill_U, skill_I, ultimate_O),
// thức tỉnh form, săn Bùa Xanh / Bùa Đỏ, tự mua trang bị và rút lui khi thấp máu.
// Kỹ năng theo bậc (rank) + vai trò (top/mid/bot/jungle/roam) nằm ở mobaBotSkill.ts (thuần, có seed).
// Bot chịu đúng giới hạn tốc độ / validateHeroMove như người chơi; không có chỉ số "gian lận".
import {
  MOBA_JUNGLE_ITEMS,
  MOBA_PARALYSIS_LEVEL,
  MOBA_ITEMS_CATALOG,
  MOBA_MAP_CONFIG,
  type MobaItemSpec,
} from '../../shared/combatConstants.ts';
import { findNearestBush, isPointInsideTeamBase, isTowerVulnerable } from '../../shared/mobaRules.ts';
import { MOBA_HERO_BODY_RADIUS, steerAroundMobaObstacles } from '../../shared/mobaCollision.ts';
import { getLaneWaypoints, type MobaMatchSimulation } from './mobaSimulation.ts';
import {
  assignTeamRoles,
  botLevelForBounty,
  botLevelForTier,
  createRng,
  getBotSkill,
  hashSeed,
  heroRoleOf,
  type BotRole,
  type BotSkill,
  type Rng,
} from './mobaBotSkill.ts';

// Tuned slightly friendlier so human players feel heroic outplaying bots with combos, bushes & CC
const BASE_BOT_SPEED = RIFT_WALK_SPEED;

const ATTACK_RANGE = 5;
const ATTACK_INTERVAL_MS = 1180;
const ATTACK_DAMAGE = 92;

const SKILL_U_RANGE = BOT_REACH.skill_U;
const SKILL_U_CD_MS = 8600;
const SKILL_U_DAMAGE = 175;

const SKILL_I_RANGE = BOT_REACH.skill_I;
const SKILL_I_CD_MS = 12200;
const SKILL_I_DAMAGE = 220;


const ULTIMATE_O_DAMAGE = 330;

const ACTION_STAGGER_MS = 560;
const ACTION_POSE_HOLD_MS = 260;
const SHOP_CHECK_INTERVAL_MS = 1500;
const MIN_ITEM_GOLD = 680;
const HERO_DETECT_RADIUS = 15;
const DEFAULT_BOT_LEVEL = 7; // Supernova II

type Point = { x: number; z: number };
type SimHero = NonNullable<ReturnType<MobaMatchSimulation['getHero']>>;
type MoveState = 'attack' | 'skill_U' | 'skill_I' | 'ultimate_O';

interface BotMemory {
  skill: BotSkill;
  rng: Rng;
  role: BotRole;
  waypoint: number;
  nextAttackAtMs: number;
  nextUAtMs: number;
  nextIAtMs: number;
  nextOAtMs: number;
  /** Next time it asks its team for the joint ultimate; how long it keeps its rage for one. */
  unionAskAtMs: number;
  unionHoldUntilMs: number;
  nextActionAtMs: number;
  nextShopCheckAtMs: number;
  activeActionState: string;
  activeActionUntilMs: number;
  retreating: boolean;
  formIndex: number;
  jumpUntilMs?: number;
  // human-like movement
  noise: number;
  nextNoiseAtMs: number;
  hesitateUntilMs: number;
  nextHesitateRollAtMs: number;
  strafeDir: 1 | -1;
  strafeFlipAtMs: number;
  mistakeUntilMs: number;
  mistakeKind: 'none' | 'stare' | 'wander';
  wanderYaw: number;
  nextMistakeRollAtMs: number;
  // perception / reaction
  lastHeroSeenAtMs: number;
  reactReadyAtMs: number;
  fightStartAtMs: number;
  dodgeUntilMs: number;
  dodgeDir: 1 | -1;
  /** Announced boss attack this bot has seen, and when it starts to step out (Infinity: caught out). */
  bossMoveAtMs: number;
  bossDodgeAtMs: number;
  // decision caches (rolled once per situation so behaviour is stable, not flickering per tick)
  ultSmart: boolean | null;
  /** The opening of the next R press this bot has judged, whether it takes it, and from when. */
  stepKey: number;
  stepUse: boolean;
  stepAtMs: number;
  discKey: string;
  discOk: boolean;
  lhKey: string;
  lhPatient: boolean;
  lhTake: boolean;
  lhWaitSinceMs: number;
  towerRespect: boolean;
  towerRespectUntilMs: number;
  disengageUntilMs: number;
  nextThreatCheckAtMs: number;
  // recall
  useRecall: boolean;
  recallAtMs: number;
  nextBackCheckAtMs: number;
  // jungle / roam / objectives
  campId: string | null;
  progress?: {x:number; z:number; at:number};
  skipCampUntil?: number;
  blockedCamp?: string;
  gankUid: string | null;
  gankUntilMs: number;

  nextGankCheckAtMs: number;
  nextSpellCheck: number;
  lastGank?: {uid:string; until:number};
  epicDecision: { id: string; join: boolean } | null;
  nextEpicCheckAtMs: number;
  epicStageSinceMs: number;
  /** The team call this bot has judged, whether it follows it, and the lane it is walking down. */
  callId: number;
  callJoin: boolean;
  walkLane: Lane | null;
  lastEnemy: { x: number; z: number; atMs: number } | null;
  ambush: { x: number; z: number; untilMs: number } | null;
  nextAmbushRollAtMs: number;
}

const memory = new WeakMap<object, BotMemory>();

interface SimBotSession {
  seed: number;
  levels: Map<string, number>;
  humanJungle?: string;
  roles: Map<1 | 2, Map<string, BotRole>>;
  calls: Map<1 | 2, TeamCall>;
}

type Lane = 'top' | 'mid' | 'bot';
/** What a team has agreed on: everybody who follows the call walks down this lane. */
interface TeamCall {
  id: number;
  lane: Lane;
  /** push: the enemy is short of heroes. group: a late walk down one lane together. */
  kind: 'push' | 'group';
  untilMs: number;
  nextLookMs: number;
  nextGroupMs: number;
}
const sessions = new WeakMap<MobaMatchSimulation, SimBotSession>();

function getSession(sim: MobaMatchSimulation): SimBotSession {
  let s = sessions.get(sim);
  if (!s) {
    s = { seed: hashSeed(sim.roomCode), levels: new Map(), roles: new Map(), calls: new Map() };
    sessions.set(sim, s);
  }
  return s;
}

export interface MobaBotTierEntry {
  uid: string;
  /** Rank tier id (ROOKIE .. PIRATE_KING) of the bot; wins over bountyElo. */
  tier?: string;
  bountyElo?: number;
  /** Direct skill level 0..17 (overrides tier/bounty). */
  level?: number;
}

/** Tell the driver how strong each bot is (call right after creating the sim). Optional `seed` for tests. */
export function registerMobaBotTiers(
  sim: MobaMatchSimulation,
  entries: readonly MobaBotTierEntry[],
  seed?: number
): void {
  const s = getSession(sim);
  if (seed !== undefined) s.seed = seed >>> 0;
  for (const e of entries) {
    const level =
      e.level !== undefined
        ? e.level
        : e.tier !== undefined
          ? botLevelForTier(e.tier)
          : e.bountyElo !== undefined
            ? botLevelForBounty(e.bountyElo)
            : DEFAULT_BOT_LEVEL;
    s.levels.set(e.uid, getBotSkill(level).level);
  }
}

/** Read-only view for tests / benches / badges. */
export function getMobaBotInfo(
  sim: MobaMatchSimulation,
  uid: string
): { level: number; tier: string; role: BotRole } | null {
  const hero = sim.getHero(uid);
  if (!hero) return null;
  const s = getSession(sim);
  const level = s.levels.get(uid) ?? DEFAULT_BOT_LEVEL;
  return { level, tier: getBotSkill(level).tier, role: resolveRole(sim, s, hero) };
}

function resolveRole(sim: MobaMatchSimulation, s: SimBotSession, hero: SimHero): BotRole {
  let plan = s.roles.get(hero.team);
  if (!plan) {
    plan = assignTeamRoles(
      sim.heroes.filter((h) => h.team === hero.team).map((h) => ({
        uid: h.uid, fighterId: h.fighterId, wish: h.laneWish,
        junglePriority: sim.isRosterBot(h.uid) ? 4 : h.summonerSpellId==='smite' ? 8 : 0,
      }))
    );
    s.roles.set(hero.team, plan);
  }
  return plan.get(hero.uid) ?? 'mid';
}

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Buff camps sit inside an arc wall with one gate. Walk the ring to the gate first instead of
 * pushing against the wall (a bot coming from its own base reaches the camp from the closed side).
 */
function campApproachPoint(
  obstacles: ReturnType<MobaMatchSimulation['getSolidObstacles']>,
  bot: Point,
  camp: Point
): Point {
  for (const o of obstacles) {
    if (o.kind !== 'arc') continue;
    if (Math.hypot(o.x - camp.x, o.z - camp.z) > 1.5) continue;
    const d = Math.hypot(bot.x - o.x, bot.z - o.z);
    if (d < o.radius - 0.5) return camp; // already inside the ring
    const phi = Math.atan2(bot.z - o.z, bot.x - o.x);
    let diff = phi - o.backAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > o.halfArcRad + 0.1) return camp; // already in the gate sector
    const gateAng = o.backAngle + Math.PI;
    let toGate = gateAng - phi;
    while (toGate > Math.PI) toGate -= Math.PI * 2;
    while (toGate < -Math.PI) toGate += Math.PI * 2;
    if (Math.abs(toGate) < 0.6) {
      return { x: o.x + (o.radius + 2.5) * Math.cos(gateAng), z: o.z + (o.radius + 2.5) * Math.sin(gateAng) };
    }
    const ang = phi + Math.sign(toGate) * Math.min(Math.abs(toGate), 0.9);
    const ring = o.radius + 4.5;
    return { x: o.x + ring * Math.cos(ang), z: o.z + ring * Math.sin(ang) };
  }
  return camp;
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function nearest<T extends Point>(from: Point, list: T[], maxDist: number): T | null {
  let best: T | null = null;
  let bestDist = maxDist;
  for (const item of list) {
    const d = dist(from, item);
    if (d < bestDist) {
      best = item;
      bestDist = d;
    }
  }
  return best;
}

/** What a tank bot buys, in this order. */
const BOT_TANK_GEAR = ['moba_tank_iron_greaves', 'moba_tank_magma_mail', 'moba_tank_oath_banner', 'moba_tank_frost_anchor', 'moba_guardian_armor', 'moba_tank_giant_heart'];

/** Best item with probability `quality`, otherwise any affordable item (sloppy shopping). */
export function selectBotShopItem(
  ownedIds: readonly string[],
  gold: number,
  quality = 1,
  rng: Rng = () => 0,
  role?: string
): MobaItemSpec | null {
  // A tank saves for the next piece of its own gear instead of picking up a sword.
  if (role === 'TANK' && rng() < quality) {
    const next = BOT_TANK_GEAR.find((id) => !ownedIds.includes(id));
    const spec = next && MOBA_ITEMS_CATALOG.find((item) => item.id === next);
    if (spec) return spec.cost <= gold ? spec : null;
  }
  const hasBoots = ownedIds.some((id) =>
    MOBA_ITEMS_CATALOG.some((spec) => spec.id === id && spec.category === 'BOOTS')
  );

  const affordable = MOBA_ITEMS_CATALOG.filter(
    item => item.cost <= gold && (!hasBoots || item.category !== 'BOOTS')
  );
  if (affordable.length === 0) return null;

  if (rng() >= quality) {
    const unowned = affordable.filter((item) => !ownedIds.includes(item.id));
    const pool = unowned.length > 0 ? unowned : affordable;
    return pool[Math.floor(rng() * pool.length) % pool.length];
  }

  if (ownedIds.length === 0) {
    const boots = affordable
      .filter((item) => item.category === 'BOOTS')
      .sort((a, b) => b.cost - a.cost);
    if (boots.length > 0) return boots[0];
  }

  const unownedNonBoots = affordable
    .filter((item) => !ownedIds.includes(item.id) && (!hasBoots || item.category !== 'BOOTS'))
    .sort((a, b) => b.cost - a.cost);
  if (unownedNonBoots.length > 0) return unownedNonBoots[0];

  const unownedAny = affordable
    .filter((item) => !ownedIds.includes(item.id))
    .sort((a, b) => b.cost - a.cost);
  if (unownedAny.length > 0) return unownedAny[0];

  return affordable.sort((a, b) => b.cost - a.cost)[0];
}

function tryBotAutoShop(
  sim: MobaMatchSimulation,
  uid: string,
  bot: SimHero,
  mem: BotMemory,
  nowMs: number
): void {
  if (nowMs < mem.nextShopCheckAtMs) return;
  mem.nextShopCheckAtMs = nowMs + SHOP_CHECK_INTERVAL_MS * (1 + (1 - mem.skill.itemQuality) * 2.5);

  if (finished(bot.items).length >= MOBA_MAP_CONFIG.economy.maxItemSlots) return;
  if (bot.gold < MIN_ITEM_GOLD) return;
  if (!sim.allowRemoteShop && !isPointInsideTeamBase(bot.x, bot.z, bot.team)) return;

  const needsTool = mem.role==='jungle' && !MOBA_JUNGLE_ITEMS.some(item=>bot.items.includes(item.id));
  const role=heroRoleOf(bot.fighterId);
  const toolId=role==='MAGE' ? 'moba_jungle_spirit_lantern' :
    role==='TANK'||role==='SUPPORT' ? 'moba_jungle_beast_hide' : 'moba_jungle_hunter_cleaver';
  const item=needsTool ? MOBA_JUNGLE_ITEMS.find(item=>item.id===toolId && item.cost<=bot.gold)
    : selectBotShopItem(bot.items, bot.gold, mem.skill.itemQuality, mem.rng, role);
  if (item) {
    const order = workshop(item, bot.items);
    if (order.blocked) return;
    for (const part of order.missing) sim.handleShopBuy(uid, part);
    sim.handleShopBuy(uid, item.id);
  }
}

function createMemory(sim: MobaMatchSimulation, s: SimBotSession, bot: SimHero): BotMemory {
  const level = s.levels.get(bot.uid) ?? DEFAULT_BOT_LEVEL;
  const rng = createRng((hashSeed(`${sim.roomCode}:${bot.uid}`) ^ s.seed) >>> 0);
  return {
    skill: getBotSkill(level),
    rng,
    role: resolveRole(sim, s, bot),
    waypoint: 0,
    nextAttackAtMs: 0,
    nextUAtMs: 0,
    nextIAtMs: 0,
    nextOAtMs: 0,
    unionAskAtMs: 0,
    unionHoldUntilMs: 0,
    nextActionAtMs: 0,
    nextShopCheckAtMs: 0,
    activeActionState: 'idle',
    activeActionUntilMs: 0,
    retreating: false,
    formIndex: 0,
    noise: 0,
    nextNoiseAtMs: 0,
    hesitateUntilMs: 0,
    nextHesitateRollAtMs: 0,
    strafeDir: rng() < 0.5 ? 1 : -1,
    strafeFlipAtMs: 0,
    mistakeUntilMs: 0,
    mistakeKind: 'none',
    wanderYaw: 0,
    nextMistakeRollAtMs: 0,
    lastHeroSeenAtMs: -1e9,
    reactReadyAtMs: 0,
    fightStartAtMs: 0,
    dodgeUntilMs: 0,
    dodgeDir: 1,
    bossMoveAtMs: 0,
    bossDodgeAtMs: 0,
    ultSmart: null,
    stepKey: 0,
    stepUse: false,
    stepAtMs: 0,
    discKey: '',
    discOk: true,
    lhKey: '',
    lhPatient: false,
    lhTake: true,
    lhWaitSinceMs: 0,
    towerRespect: true,
    towerRespectUntilMs: 0,
    disengageUntilMs: 0,
    nextThreatCheckAtMs: 0,
    useRecall: false,
    recallAtMs: -1e9,
    nextBackCheckAtMs: 3000 + rng() * 4000,
    campId: null,
    gankUid: null,
    gankUntilMs: 0,

    nextGankCheckAtMs: 0,
    nextSpellCheck: 0,
    epicDecision: null,
    nextEpicCheckAtMs: 0,
    epicStageSinceMs: 0,
    callId: 0,
    callJoin: false,
    walkLane: null,
    lastEnemy: null,
    ambush: null,
    nextAmbushRollAtMs: 0,
  };
}

const roleSpells = Object.fromEntries(DRAFT_LANES.map((l) => [l.id, l.spell])) as Record<BotRole, MobaSummonerSpellId>;

function useSummoner(sim:MobaMatchSimulation, bot:SimHero, mem:BotMemory, now:number,
  enemies:SimHero[], allies:SimHero[], home:Point):boolean {
  if (bot.summonerCooldownSec>0 || now<mem.nextSpellCheck || bot.recalling) return false;
  const {skill,rng}=mem;
  mem.nextSpellCheck=now+skill.reactionMinMs;
  const hp=bot.hp/bot.maxHp;
  const foe=nearest(bot,enemies,12);
  const danger=!!foe || sim.towers.some(t=>t.alive && t.team!==bot.team && dist(bot,t)<t.range);
  const cast=()=>sim.castSummonerSpell(bot.uid,undefined,undefined,now).ok;
  switch(bot.summonerSpellId){
    case 'smite': {
      const monster=nearest(bot,sim.monsters.filter(m=>m.alive),9.001);
      const heroFirst=bot.level>=MOBA_PARALYSIS_LEVEL && foe && dist(bot,foe)<=9 &&
        (!monster || dist(bot,foe)<dist(bot,monster));
      const contest=sim.monsters.some(m=>m.alive && (m.kind==='kraken'||m.kind==='sea_king') &&
        (m.inCombat || mem.epicDecision?.id===m.id && mem.epicDecision.join) && dist(bot,m)<55);
      if(heroFirst){
        if(!contest && foe.hp<foe.maxHp*.55 && rng()<skill.gankAwareness) return cast();
      } else if(monster){
        const epic=monster.kind==='kraken'||monster.kind==='sea_king';
        const damage=700+55*bot.level;
        if((epic||!contest) && monster.hp<=damage && rng()<.25+.75*skill.objectiveAwareness) return cast();
      }
      break;
    }
    case 'heal':
      if(allies.some(a=>dist(bot,a)<=8.5 && a.hp/a.maxHp<.33+.23*skill.threatAwareness &&
          (a.uid===bot.uid || enemies.some(e=>dist(a,e)<14)))) return cast();
      break;
    case 'barrier':
      if(danger && hp<.24+.22*skill.threatAwareness && bot.shieldHp<=0) return cast();
      break;
    case 'execute':
      if(enemies.some(e=>dist(bot,e)<=8 && e.hp<=180+Math.round((e.maxHp-e.hp)*.18))) return cast();
      break;
    case 'flash':
      if(danger && hp<.35 && rng()<skill.threatAwareness)
        return sim.castSummonerSpell(bot.uid,home.x-bot.x,home.z-bot.z,now).ok;
      break;
  }
  return false;
}

export function driveMobaBots(
  sim: MobaMatchSimulation,
  botUids: readonly string[],
  dt: number,
  nowMs: number
): void {
  if (!botUids.length) return;
  const session = getSession(sim);
  // A human may equip Smite after the first simulation tick. Never change a takeover's loadout.
  const humanJungle = sim.heroes.filter(h=>!sim.isRosterBot(h.uid) && h.summonerSpellId==='smite')
    .map(h=>h.uid).join('|');
  if (session.humanJungle!==humanJungle) {
    session.humanJungle=humanJungle;
    session.roles.clear();
    for (const h of sim.heroes) {
      const state=memory.get(h);
      if (!state) continue;
      const role=resolveRole(sim,session,h);
      if (state.role!==role) {
        state.role=role;
        state.waypoint=0;
        state.campId=null; state.gankUid=null; state.epicDecision=null;
      }
    }
  }
  for (const uid of botUids) {
    const bot = sim.getHero(uid);
    if (!bot) continue;
    let mem = memory.get(bot);
    if (!mem) {
      mem = createMemory(sim, session, bot);
      memory.set(bot, mem);
    }
    if (sim.isRosterBot(uid) && bot.summonerCooldownSec<=0) {
      const spell=roleSpells[mem.role];
      if (bot.summonerSpellId!==spell) sim.selectSummonerSpell(uid,spell);
    }
    if (!bot.alive) {
      mem.waypoint = 0;
      mem.retreating = false;
      mem.activeActionUntilMs = 0;
      mem.campId = null;
      mem.gankUid = null;
      mem.epicDecision = null;
      mem.ambush = null;
      mem.useRecall = false;
      continue;
    }
    driveOneBot(sim, uid, bot, mem, dt, nowMs);
  }
}

/**
 * The further presses of the own R (shared/ultimateSteps). A bot presses only what would touch
 * somebody it sees; weaker bots react late, let presses pass and set seals off too early.
 */
function pressUltimateAgain(sim: MobaMatchSimulation, uid: string, bot: SimHero, mem: BotMemory, nowMs: number): void {
  const st = bot.step;
  const running = bot.ultimate;
  if (!st) return;
  const wit = mem.skill.ultSmartness;
  const foes: StepUnit[] = sim.heroes
    .filter((e) => e.alive && e.team !== bot.team && !phased(e.fighterId, e.passive, nowMs) && sim.isHeroVisibleToTeam(e.uid, bot.team, nowMs))
    .sort((a, b) => dist(bot, a) - dist(bot, b))
    .map((e) => ({ uid: e.uid, x: e.x, z: e.z }));

  if (running?.hold !== undefined) {
    const { spec, target } = running.cast;
    const held = nowMs - running.hold;
    const near = foes.filter((e) => dist(bot, e) < spec.range * 1.3).sort((a, b) => dist(target, a) - dist(target, b))[0];
    if (near) sim.steerUltimate(uid, near.x, near.z);
    // Strong bots wait for the full charge; everybody lets go when the prey is about to leave.
    const patience = Math.min(CHARGE.fullMs + 120, 380 + wit * 1150);
    const leaving = near ? dist(bot, near) > spec.range * 0.92 : held > 700;
    if (held > 260 && (held >= patience || leaving)) sim.castStep(uid, near?.x ?? target.x, near?.z ?? target.z, nowMs);
    return;
  }
  if (!stepReady(st, nowMs) || (running && st.plan.kind !== 'burst')) return;
  if (mem.stepKey !== st.opensAt) {
    mem.stepKey = st.opensAt;
    mem.stepUse = mem.rng() < 0.4 + 0.6 * wit;
    mem.stepAtMs = nowMs + 120 + (1 - wit) * 620 * mem.rng();
  }
  if (!mem.stepUse || nowMs < mem.stepAtMs) return;
  const kind = st.plan.kind;
  const lasts = st.closesAt - nowMs;
  const half = MOBA_MAP_CONFIG.halfSize - 2;
  const hpFrac = bot.hp / Math.max(1, bot.maxHp);

  if (kind === 'guard') {
    // The stance is worth it against somebody who is striking right now.
    const threat = sim.heroes.some((e) => e.alive && e.team !== bot.team && dist(bot, e) < 11 && e.state !== 'idle' && e.state !== 'walk' && e.state !== 'run');
    if (threat || lasts < 900) sim.castStep(uid, foes[0]?.x ?? bot.x, foes[0]?.z ?? bot.z, nowMs);
    return;
  }
  if (kind === 'swap' && st.pressed === 0) {
    const prey = foes.find((e) => swapPartner(st, { uid, x: bot.x, z: bot.z }, e, [e]));
    if (prey) sim.castStep(uid, prey.x, prey.z, nowMs);
    return;
  }
  if (kind === 'throw') {
    // Towards the own side of the map, where friends and towers wait.
    const side = bot.team === 1 ? -1 : 1;
    if (wit > 0.4 || lasts < 300) sim.castStep(uid, bot.x + side * 14, bot.z - side * 14, nowMs);
    return;
  }
  if (kind === 'chase') {
    const prey = foes.find((e) => st.marks.has(e.uid));
    if (!prey) return;
    const victim = sim.getHero(prey.uid)!;
    const guarded = sim.towers.some((t) => t.hp > 0 && t.team !== bot.team && dist(t, prey) < 15);
    const bold = victim.hp / Math.max(1, victim.maxHp) < hpFrac + 0.15;
    if (wit < 0.35 || (bold && (!guarded || hpFrac > 0.7))) sim.castStep(uid, prey.x, prey.z, nowMs);
    return;
  }
  const marked = foes.filter((e) => st.marks.has(e.uid));
  const spots = kind === 'decoy' && foes[0]
    ? [hpFrac < 0.5 ? { x: 2 * bot.x - foes[0].x, z: 2 * bot.z - foes[0].z } : { x: 1.5 * foes[0].x - 0.5 * bot.x, z: 1.5 * foes[0].z - 0.5 * bot.z }]
    : foes.length ? foes : [{ x: bot.x + Math.sin(bot.facingYaw) * 6, z: bot.z + Math.cos(bot.facingYaw) * 6 }];
  let best: { x: number; z: number } | undefined;
  let most = 0;
  for (const spot of spots) {
    const aim = aimStep(st, { x: bot.x, z: bot.z, yaw: bot.facingYaw }, spot, marked, half, true);
    if (!aim) continue;
    const hits = foes.filter((e) => ultimateHits(aim.cast, e)).length;
    if (hits > most) {
      most = hits;
      best = spot;
    }
  }
  if (!best) return;
  if (kind === 'mark' && wit > 0.35) {
    // Let the seal ripen unless its bearer is about to get away or is nearly dead already.
    const far = marked.some((e) => dist(bot, e) > st.plan.strikes[0].range * 0.85);
    const weak = marked.some((e) => (sim.getHero(e.uid)?.hp ?? 0) < 700);
    if (nowMs - st.opensAt < 1400 && !far && !weak) return;
  }
  if (kind === 'field' && wit > 0.35 && lasts > 900) {
    // The zone keeps burning them; end it when somebody reaches its edge.
    const edge = st.plan.strikes[0].radius * 0.72;
    if (foes.every((e) => dist(st.plan.zone?.own ? bot : st.at, e) < edge)) return;
  }
  sim.castStep(uid, best.x, best.z, nowMs);
}

/** Heroes a bot wants beside it before it wakes a river boss; only the last kraken needs a team. */
const bossParty = (stage: number, awareness: number): number => (stage < 3 ? 1 : awareness > 0.55 ? 4 : 3);

/** Before this the lanes belong to those who farm them. */
const CALLS_FROM_SEC = 540;
/** From here on a team also walks down a lane together without having won a fight first. */
const GROUP_FROM_SEC = 960;
const FACING: Record<Lane, Lane> = { top: 'bot', mid: 'mid', bot: 'top' };

/** Which lane a team should push now: near to its heroes, with a wave already on the way, and close to the end. */
function bestLane(sim: MobaMatchSimulation, team: 1 | 2): Lane {
  const mates = sim.heroes.filter((h) => h.alive && h.team === team);
  const foes = sim.towers.filter((t) => t.alive && t.team !== team);
  let best: Lane = 'mid';
  let low = Infinity;
  for (const lane of ['mid', 'top', 'bot'] as const) {
    const next = foes.find((t) => t.tier === `outer_${FACING[lane]}`) ?? foes.find((t) => t.tier === `inner_${FACING[lane]}`) ??
      foes.find((t) => t.tier === `base_${FACING[lane]}`) ?? foes.find((t) => t.tier === 'nexus');
    if (!next) continue;
    const walk = mates.reduce((sum, h) => sum + dist(h, next), 0) / Math.max(1, mates.length);
    let wave = 90;
    for (const m of sim.minions) if (m.team === team && m.lane === lane) wave = Math.min(wave, dist(m, next));
    const prize = next.tier === 'nexus' ? 45 : next.tier.startsWith('base') ? 30 : next.tier.startsWith('inner') ? 14 : 0;
    const score = walk * 0.6 + wave - prize;
    if (score < low) {
      low = score;
      best = lane;
    }
  }
  return best;
}

/** The call of this team, looked at once a second: a won fight is worth towers, and late in the match a team goes together. */
function teamCall(sim: MobaMatchSimulation, s: SimBotSession, team: 1 | 2, nowMs: number): TeamCall | null {
  if (sim.elapsedSec < CALLS_FROM_SEC) return null;
  let c = s.calls.get(team);
  if (!c) s.calls.set(team, c = { id: 0, lane: 'mid', kind: 'push', untilMs: 0, nextLookMs: 0, nextGroupMs: 0 });
  if (nowMs >= c.nextLookMs) {
    c.nextLookMs = nowMs + 1000;
    const mates = sim.heroes.filter((h) => h.team === team && h.alive);
    const foes = sim.heroes.filter((h) => h.team !== team && h.alive).length;
    const running = nowMs < c.untilMs;
    if (mates.length >= 2 && (mates.length - foes >= 2 || (foes <= 2 && mates.length > foes))) {
      if (!running || c.kind !== 'push') Object.assign(c, { id: c.id + 1, lane: bestLane(sim, team), kind: 'push' });
      c.untilMs = nowMs + 9000;
    } else if (running) {
      // A lost fight ends the walk.
      if (mates.length < foes) c.untilMs = nowMs;
    } else if (sim.elapsedSec >= GROUP_FROM_SEC && nowMs >= c.nextGroupMs && mates.length >= 4 &&
        mates.filter((h) => h.hp > h.maxHp * 0.6).length >= 3) {
      Object.assign(c, { id: c.id + 1, lane: bestLane(sim, team), kind: 'group' });
      c.untilMs = nowMs + 42000;
      c.nextGroupMs = nowMs + 75000;
    }
  }
  return nowMs < c.untilMs ? c : null;
}

function driveOneBot(
  sim: MobaMatchSimulation,
  uid: string,
  bot: SimHero,
  mem: BotMemory,
  dt: number,
  nowMs: number
): void {
  pressUltimateAgain(sim, uid, bot, mem, nowMs);
  if (bot.ultimate) {
    // Better bots keep a running beam on the hero they aimed at.
    if (steerRate(bot.ultimate.cast.spec) && mem.skill.ultSmartness > 0.45) {
      const { origin, target, spec } = bot.ultimate.cast;
      const yaw = Math.atan2(target.x - origin.x, target.z - origin.z);
      let best: SimHero | undefined;
      let off = 0.7;
      for (const e of sim.heroes) {
        if (!e.alive || e.team === bot.team || dist(bot, e) > spec.range || !sim.isHeroVisibleToTeam(e.uid, bot.team, nowMs)) continue;
        const a = Math.atan2(e.x - origin.x, e.z - origin.z) - yaw;
        const turn = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
        if (turn < off) {
          off = turn;
          best = e;
        }
      }
      if (best) sim.steerUltimate(uid, best.x, best.z);
    }
    return;
  }
  const skill = mem.skill;
  const rng = mem.rng;

  // Same rules as players: unlock early when allowed, then use the highest unlocked form.
  sim.tryEarlyAwakenUnlock(uid, true);
  mem.formIndex = sim.getUnlockedFormTier(uid);

  // Respect authoritative Crowd Control (stun/airborne/root/silence)
  const ccMods = sim.getHeroCcModifiers(uid);
  if (!ccMods.canMove && !ccMods.canCast) return;

  tryBotAutoShop(sim, uid, bot, mem, nowMs);

  const combatStats = sim.getHeroCombatStats(uid);
  const botSpeed =
    BASE_BOT_SPEED *
    (1 + (combatStats?.speedPct ?? 0) / 100) *
    ccMods.moveSpeedMult *
    (sim.getFormBonus(uid)?.moveSpeedMult ?? 1);
  const cdrScale = 1 - Math.min(50, combatStats?.cdrPct ?? 0) / 100;

  const obstacles = sim.getSolidObstacles();
  const preferSign: 1 | -1 = (bot.slot & 1) === 0 ? 1 : -1;
  const hpFrac = bot.hp / Math.max(1, bot.maxHp);

  // Slow heading drift: no ruler-straight lines.
  if (nowMs >= mem.nextNoiseAtMs) {
    mem.nextNoiseAtMs = nowMs + 220 + rng() * 260;
    const amp = skill.steeringNoiseRad;
    mem.noise = clamp(mem.noise * 0.55 + (rng() * 2 - 1) * amp * 0.9, -amp * 1.4, amp * 1.4);
  }

  /** Step along a direction (not a point). Speed never exceeds botSpeed (validateHeroMove enforces it again). */
  const moveDir = (
    dx: number,
    dz: number,
    speedMult = 1,
    noiseScale = 1,
    maxDist = Infinity,
    faceYaw?: number
  ) => {
    if (!ccMods.canMove) return;
    const d = Math.hypot(dx, dz);
    if (d <= 0.01) return;
    let ndx = dx;
    let ndz = dz;
    const ang = mem.noise * noiseScale;
    if (ang !== 0) {
      const c = Math.cos(ang);
      const s = Math.sin(ang);
      ndx = dx * c - dz * s;
      ndz = dx * s + dz * c;
    }
    // A bot oscillating at a corner moves each tick but makes no net progress.
    if (!mem.progress || nowMs - mem.progress.at >= 1500) {
      if (mem.progress && nowMs - mem.progress.at < 2000 && d > 3 &&
          dist(bot, mem.progress) < 1.8 && nowMs >= (mem.jumpUntilMs ?? 0) + 900) {
        mem.jumpUntilMs = nowMs + 480;
        if (mem.campId) {
          mem.blockedCamp = mem.campId;
          mem.skipCampUntil = nowMs + 22000;
          mem.campId = null;
        }
      }
      mem.progress = {x:bot.x,z:bot.z,at:nowMs};
    }
    const jumping = nowMs < (mem.jumpUntilMs ?? 0);
    const steered = jumping ? {x:ndx/d,z:ndz/d} : steerAroundMobaObstacles(
      bot.x,
      bot.z,
      ndx,
      ndz,
      MOBA_HERO_BODY_RADIUS,
      6.2,
      obstacles,
      preferSign
    );
    const step = Math.min(maxDist, botSpeed * dt * speedMult);
    const prevX = bot.x;
    const prevZ = bot.z;
    const botY = mem.jumpUntilMs && nowMs < mem.jumpUntilMs ? 1.55 : 0;
    const nx = bot.x + steered.x * step;
    const nz = bot.z + steered.z * step;
    const yaw = faceYaw ?? Math.atan2(steered.x, steered.z);
    sim.validateHeroMove(uid, nx, botY, nz, yaw, botY > 0 ? 'jump' : 'run', mem.formIndex, nowMs, true);
    if (
      step > 0.12 &&
      Math.hypot(bot.x - prevX, bot.z - prevZ) < step * 0.22 &&
      (!mem.jumpUntilMs || nowMs >= mem.jumpUntilMs + 900)
    ) {
      mem.jumpUntilMs = nowMs + 480;
    }
  };
  const moveTo = (target: Point, noiseScale = 1) => {
    const dx = target.x - bot.x;
    const dz = target.z - bot.z;
    const d = Math.hypot(dx, dz);
    // noise fades out near the destination so the bot still arrives
    moveDir(dx, dz, 1, noiseScale * Math.min(1, d / 10), d);
  };
  const hold = (yaw: number, state: string) => {
    sim.validateHeroMove(uid, bot.x, 0, bot.z, yaw, state, mem.formIndex, nowMs, true);
  };

  // ---------------------------------------------------------------- perception
  const enemyHeroes = sim.heroes.filter(
    (h) => h.alive && h.team !== bot.team && !phased(h.fighterId,h.passive,nowMs) && sim.isHeroVisibleToTeam(h.uid, bot.team, nowMs)
  );
  const allyHeroes = sim.heroes.filter((h) => h.alive && h.team === bot.team);
  const teamRoles = sessions.get(sim)?.roles.get(bot.team);
  const bases = MOBA_MAP_CONFIG.bases;
  const fountain = bot.team === 1 ? bases.blue.fountain : bases.red.fountain;
  const ownTowers = sim.towers.filter((t) => t.alive && t.team === bot.team);
  const homeAnchor = nearest(bot, ownTowers, 400) ?? fountain;

  if(ccMods.canCast && useSummoner(sim,bot,mem,nowMs,enemyHeroes,allyHeroes,fountain)) return;

  // ---------------------------------------------------------------- step out of an announced boss attack
  for (const mon of sim.monsters) {
    const mv = mon.move;
    if (!mv || mv.landed) continue;
    const out = escapeBossMove(mv.spec, mv.zones, mv.yaw, mon, bot.x, bot.z, 1);
    if (!out) continue;
    if (mem.bossMoveAtMs !== mv.hitAtMs) {
      mem.bossMoveAtMs = mv.hitAtMs;
      const sees = rng() < 0.3 + 1.05 * skill.dodgeChance;
      mem.bossDodgeAtMs = sees ? nowMs + 90 + skill.reactionMinMs + rng() * (skill.reactionMaxMs - skill.reactionMinMs) : Infinity;
    }
    if (nowMs >= mem.bossDodgeAtMs) {
      moveDir(out.x, out.z, 1, 0.1, Infinity, Math.atan2(mon.x - bot.x, mon.z - bot.z));
      return;
    }
  }

  // ---------------------------------------------------------------- blunders (stare / wander / wasted cast)
  if (nowMs < mem.mistakeUntilMs) {
    if (mem.mistakeKind === 'stare') {
      hold(bot.facingYaw, 'idle');
      return;
    }
    if (mem.mistakeKind === 'wander') {
      moveDir(Math.sin(mem.wanderYaw), Math.cos(mem.wanderYaw), 0.8, 0.5);
      return;
    }
  } else if (nowMs >= mem.nextMistakeRollAtMs) {
    mem.nextMistakeRollAtMs = nowMs + 500;
    if (rng() < skill.mistakeRatePerSec * 0.5 && !bot.recalling) {
      const k = rng();
      if (k < 0.45) {
        mem.mistakeKind = 'stare';
        mem.mistakeUntilMs = nowMs + 450 + rng() * 650;
      } else if (k < 0.8) {
        mem.mistakeKind = 'wander';
        mem.wanderYaw = rng() * Math.PI * 2;
        mem.mistakeUntilMs = nowMs + 500 + rng() * 700;
      } else if (ccMods.canCast && nowMs >= mem.nextUAtMs) {
        // wasted cast into thin air
        mem.nextUAtMs = nowMs + Math.round(SKILL_U_CD_MS * cdrScale);
        mem.activeActionState = 'skill_U';
        mem.activeActionUntilMs = nowMs + ACTION_POSE_HOLD_MS;
        hold(bot.facingYaw + (rng() - 0.5) * 1.4, 'skill_U');
        return;
      }
    }
  }

  // ---------------------------------------------------------------- dodge animation (bot-vs-bot misses)
  if (nowMs < mem.dodgeUntilMs) {
    const toward = enemyHeroes.length > 0 ? nearest(bot, enemyHeroes, 40) : null;
    const baseYaw = toward ? Math.atan2(toward.x - bot.x, toward.z - bot.z) : bot.facingYaw;
    const side = baseYaw + (Math.PI / 2) * mem.dodgeDir;
    moveDir(Math.sin(side), Math.cos(side), 1, 0.2, Infinity, baseYaw);
    return;
  }

  // ---------------------------------------------------------------- recall channel
  const nearestEnemy = nearest(bot, enemyHeroes, 30);
  if (bot.recalling) {
    if (nearestEnemy && dist(bot, nearestEnemy) < 14) {
      sim.requestRecall(uid, true);
    } else {
      hold(bot.facingYaw, 'idle');
      return;
    }
  }

  // ---------------------------------------------------------------- retreat / recall
  if (hpFrac < skill.retreatHpFrac && !mem.retreating) {
    mem.retreating = true;
    mem.useRecall = rng() < skill.threatAwareness * 0.7 + 0.25 && skill.level >= 1;
    mem.recallAtMs = -1e9;
  }
  if (mem.retreating) {
    if (hpFrac > 0.82) {
      mem.retreating = false;
      mem.waypoint = 0;
      mem.campId = null;
    } else {
      const enemyClose = nearest(bot, enemyHeroes, 22);
      const closeBush = !bot.inBush && hpFrac > 0.1 && skill.bushPlay >= 0.1 ? findNearestBush(bot.x, bot.z, 14) : null;
      // At home the fountain heals: channelling there again only roots the bot for six more seconds.
      const home = isPointInsideTeamBase(bot.x, bot.z, bot.team);
      if (mem.useRecall && !home && !enemyClose && nowMs - mem.recallAtMs > 7000) {
        if (closeBush && dist(closeBush, bot) > 3 && dist(closeBush, fountain) < dist(bot, fountain)) {
          moveTo(closeBush);
        } else if (sim.requestRecall(uid)) {
          mem.recallAtMs = nowMs;
          hold(bot.facingYaw, 'idle');
        }
        return;
      }
      if (closeBush && enemyClose && dist(closeBush, fountain) < dist(bot, fountain)) {
        moveTo(closeBush);
      } else {
        moveTo(fountain);
      }
      return;
    }
  }

  // A teammate calls for the joint ultimate and this bot is ready too: run to its side.
  const unionCall = hpFrac > 0.2 ? sim.unionCallFor(uid, nowMs) : null;
  if (unionCall && dist(bot, unionCall) > UNION.near * 0.65) {
    moveTo(unionCall, 0.2);
    return;
  }

  // occasional back-to-base for shopping when rich and safe
  if (nowMs >= mem.nextBackCheckAtMs) {
    mem.nextBackCheckAtMs = nowMs + 4000 + rng() * 4000;
    if (
      !bot.recalling &&
      !nearestEnemy &&
      finished(bot.items).length < MOBA_MAP_CONFIG.economy.maxItemSlots &&
      bot.gold >= MIN_ITEM_GOLD * 1.9 &&
      !isPointInsideTeamBase(bot.x, bot.z, bot.team) &&
      rng() < skill.itemQuality * 0.8 &&
      hpFrac < 1 - skill.recallHpFrac * 0.25
    ) {
      if (sim.requestRecall(uid)) {
        mem.recallAtMs = nowMs;
        hold(bot.facingYaw, 'idle');
        return;
      }
    }
  }

  // ---------------------------------------------------------------- targets
  const heroCands = enemyHeroes.filter((h) => dist(bot, h) <= HERO_DETECT_RADIUS);
  let heroTarget: (typeof enemyHeroes)[number] | null = null;
  {
    let bestScore = Infinity;
    for (const h of heroCands) {
      const hf = h.hp / Math.max(1, h.maxHp);
      const score = dist(bot, h) / HERO_DETECT_RADIUS + hf * skill.threatAwareness * 0.8;
      if (score < bestScore) {
        bestScore = score;
        heroTarget = h;
      }
    }
  }
  if (heroTarget) {
    mem.lastEnemy = { x: heroTarget.x, z: heroTarget.z, atMs: nowMs };
    if (nowMs - mem.lastHeroSeenAtMs > 800) {
      // newly noticed an enemy: human-like reaction delay before engaging
      mem.reactReadyAtMs = nowMs + skill.reactionMinMs + rng() * (skill.reactionMaxMs - skill.reactionMinMs);
      mem.fightStartAtMs = mem.reactReadyAtMs;
      mem.ultSmart = mem.ultSmart ?? rng() < skill.ultSmartness;
    }
    mem.lastHeroSeenAtMs = nowMs;
  }
  const engagedHero = heroTarget && nowMs >= mem.reactReadyAtMs ? heroTarget : null;

  // disengage when outnumbered
  if (engagedHero && nowMs >= mem.nextThreatCheckAtMs) {
    mem.nextThreatCheckAtMs = nowMs + 700;
    const enemiesNear = enemyHeroes.filter((h) => dist(bot, h) < 24).length;
    const alliesNear = allyHeroes.filter((h) => dist(bot, h) < 24).length;
    if (
      rng() < skill.threatAwareness &&
      (enemiesNear >= alliesNear + 1 || (enemiesNear >= alliesNear && hpFrac < 0.45))
    ) {
      mem.disengageUntilMs = nowMs + 1800 + rng() * 1200;
    }
  }
  if (nowMs < mem.disengageUntilMs) {
    if (dist(bot, homeAnchor) > 9) moveTo(homeAnchor);
    else hold(bot.facingYaw, 'idle');
    return;
  }

  // Revisit skipped objectives. Follow a nearby teammate's call instead of splitting across pits.
  const epics = sim.monsters.filter(m=>m.alive && (m.kind==='sea_king'||m.kind==='kraken'));
  let epicTarget: (typeof epics)[number] | null = null;
  let epicStage: Point | null = null;
  const isJungler=mem.role==='jungle';
  const rotates=isJungler || mem.role==='roam';
  if (mem.epicDecision && (!epics.some(m=>m.id===mem.epicDecision?.id) || hpFrac<.43)) {
    mem.epicDecision=null;
    mem.epicStageSinceMs=0;
  }
  if (!engagedHero && epics.length && hpFrac>.43) {
    if (nowMs>=mem.nextEpicCheckAtMs && !mem.epicDecision) {
      const awareness=skill.objectiveAwareness;
      mem.nextEpicCheckAtMs=nowMs+Math.round(9500-7600*awareness);
      const leader=allyHeroes.find(a=>teamRoles?.get(a.uid)==='jungle');
      const focus=leader && memory.get(leader)?.epicDecision?.id;
      const e=epics.find(m=>m.id===focus) ??
        epics.find(m=>allyHeroes.some(a=>dist(a,m)<16)) ?? nearest(leader??bot,epics,400);
      const party=e ? bossParty(e.stage,awareness) : 1;
      if (e && bot.level>=(awareness>.6?4:6) && hpFrac>.58 &&
          (party<2 || allyHeroes.filter(a=>a.hp>a.maxHp*.55).length>=party)) {
        const near=allyHeroes.filter(a=>a.uid!==uid && dist(a,e)<32).length;
        const danger=enemyHeroes.filter(h=>dist(h,e)<25).length;
        // The last kraken is work for the whole team: whoever hears the call comes.
        const help=party>1 ? focus===e.id || near>0 : near>0 && dist(bot,e)<62 && (near<3 || danger>=2);
        if ((rotates || help) && (danger<=near+1 || awareness<.5) &&
            rng()<(party>1 && help ? .3+.7*awareness : awareness*(rotates?1:.82))) {
          mem.epicDecision={id:e.id,join:true};
          mem.epicStageSinceMs=0;
        }
      }
    }
    const dec = mem.epicDecision;
    if (dec && dec.join) {
      const e = epics.find((m) => m.id === dec.id) ?? null;
      if (e) {
        const dx = fountain.x - e.x;
        const dz = fountain.z - e.z;
        const dl = Math.max(1, Math.hypot(dx, dz));
        epicStage = { x: e.x + (dx / dl) * 15, z: e.z + (dz / dl) * 15 };
        const alliesAtEpic = allyHeroes.filter((a) => a.uid !== bot.uid && dist(a, e) < 22).length;
        const atStage = dist(bot, epicStage) < 7 || dist(bot, e) < 18;
        if (atStage && mem.epicStageSinceMs === 0) mem.epicStageSinceMs = nowMs;
        const party = bossParty(e.stage, skill.objectiveAwareness);
        const waited = mem.epicStageSinceMs > 0 && nowMs - mem.epicStageSinceMs > (party > 1 ? 21000 : 7000);
        if (party > 1 && alliesAtEpic + 1 < party && e.hp > e.maxHp * (e.inCombat ? 0.35 : 0.9) && (waited || e.inCombat && atStage)) {
          // Too few came, or too few are left: go back to the lanes and try again later.
          mem.epicDecision = null;
          mem.epicStageSinceMs = 0;
          mem.nextEpicCheckAtMs = nowMs + 22000 + rng() * 16000;
          epicStage = null;
        } else if (alliesAtEpic + 1 >= Math.max(2, party) || (waited && party < 2) || e.hp < e.maxHp * 0.55 || (party < 2 && dist(bot, e) < 14)) {
          if (atStage) epicTarget = e;
        }
      }
    }
  }

  // Jungle camps (junglers) and buffs
  // Only use team vision. Prefer overextended opponents and lanes where a rotation wins numbers.
  let gank:SimHero|undefined;
  if (rotates && !engagedHero && !epicStage && hpFrac>.52) {
    const awareness=skill.gankAwareness;
    const exposed=(h:SimHero)=>!sim.towers.some(t=>t.team!==bot.team && t.alive && dist(t,h)<t.range+2);
    gank=enemyHeroes.find(h=>h.uid===mem.gankUid && nowMs<mem.gankUntilMs && exposed(h));
    if(!gank && nowMs>=mem.nextGankCheckAtMs && bot.level>=(awareness>.55?2:3)){
      mem.nextGankCheckAtMs=nowMs+Math.round(7100-5200*awareness);
      if(rng()<awareness){
        let best=-Infinity;
        for(const h of enemyHeroes){
          const distance=dist(bot,h), health=h.hp/h.maxHp;
          if(distance>42+58*awareness || !exposed(h) ||
             (mem.lastGank?.uid===h.uid && nowMs<mem.lastGank.until))continue;
          const friends=allyHeroes.filter(a=>a.uid!==uid && dist(a,h)<25).length;
          const guards=enemyHeroes.filter(other=>other!==h && dist(other,h)<21).length;
          if(guards>friends || health>.36+awareness*.29+(friends>0 ? .33 : 0))continue;
          const score=(1-health)*2+Math.min(2,friends)*.52-guards*.68-distance/100;
          if(score>best){best=score;gank=h;}
        }
      }
      if(gank){
        mem.gankUid=gank.uid;
        mem.gankUntilMs=nowMs+Math.min(19000,4000+1200*dist(bot,gank)/botSpeed);
        mem.lastGank={uid:gank.uid,until:mem.gankUntilMs+8000};
      }
    }
  }
  if(!gank)mem.gankUid=null;
  if(gank && dist(bot,gank)>HERO_DETECT_RADIUS){
    moveTo(gank);
    return;
  }
  if(epicStage && !epicTarget){
    if(dist(bot,epicStage)>4) moveTo(epicStage);
    else hold(bot.facingYaw,'idle');
    return;
  }
  // A call of the team: whoever follows it leaves camps and partners alone and walks down that lane.
  let siege: Lane | null = null;
  if (!epicTarget && hpFrac > 0.42) {
    const session = getSession(sim);
    const call = teamCall(sim, session, bot.team, nowMs);
    if (call) {
      if (mem.callId !== call.id) {
        mem.callId = call.id;
        mem.callJoin = rng() < (call.kind === 'push' ? 0.35 : 0.1) + (call.kind === 'push' ? 0.65 : 0.85) * skill.objectiveAwareness;
      }
      if (mem.callJoin) siege = call.lane;
    }
  }
  if (siege) {
    mem.campId = null;
    mem.ambush = null;
  }
  let campTarget: (typeof sim.monsters)[number] | null = null;
  let campGoal: Point | null = null;
  if (!engagedHero && !epicTarget && !siege && isJungler) {
    const ownSide = (m: (typeof sim.monsters)[number]) => m.teamSide === bot.team;
    const invade = isJungler && skill.level >= 3 && hpFrac > 0.7 && skill.objectiveAwareness > 0.6;
    const camps = sim.monsters.filter(
      (m) =>
        m.alive &&
        m.kind !== 'sea_king' &&
        m.kind !== 'kraken' &&
        (m.id !== mem.blockedCamp || nowMs >= (mem.skipCampUntil ?? 0)) &&
        (ownSide(m) || (invade && m.teamSide !== 0 && dist(m, fountain) < 190))
    );
    let cur = mem.campId ? camps.find((m) => m.id === mem.campId) ?? null : null;
    if (!cur) {
      let bestScore = Infinity;
      for (const m of camps) {
        const buff = m.kind === 'blue_buff' || m.kind === 'red_buff';
        const score = dist(bot, m) - (buff ? 20 : 0) + (ownSide(m) ? 0 : 55);
        if (score < bestScore) {
          bestScore = score;
          cur = m;
        }
      }
      mem.campId = cur?.id ?? null;
    }
    if (cur) {
      campGoal = campApproachPoint(obstacles, bot, { x: cur.homeX, z: cur.homeZ });
      if (dist(bot, cur) < 14) campTarget = cur;
    }
  }

  const minion = !engagedHero && !campGoal
    ? nearest(
        bot,
        sim.minions.filter((m) => m.team !== bot.team),
        14
      )
    : null;
  const tower = nearest(
    bot,
    sim.towers.filter((t) => t.alive && t.team !== bot.team),
    18
  );
  // Không lao vào tầm trụ khi chưa có lính đỡ đạn.
  const covered =
    tower !== null && sim.minions.some((m) => m.team === bot.team && dist(m, tower) < tower.range);
  if (nowMs >= mem.towerRespectUntilMs) {
    mem.towerRespectUntilMs = nowMs + 4000;
    mem.towerRespect = rng() < 0.4 + 0.6 * skill.threatAwareness;
  }
  if (tower && !covered && dist(bot, tower) < tower.range + 1 && mem.towerRespect) {
    moveTo({ x: bot.x * 2 - tower.x, z: bot.z * 2 - tower.z });
    return;
  }

  type Target =
    | { kind: 'hero'; id: string; pos: Point; hp: number; maxHp: number }
    | { kind: 'monster'; id: string; pos: Point; hp: number; maxHp: number; epic: boolean }
    | { kind: 'minion'; id: string; pos: Point; hp: number; maxHp: number }
    | { kind: 'tower'; id: string; pos: Point; hp: number; maxHp: number };
  let target: Target | null = null;
  if (engagedHero) {
    target = { kind: 'hero', id: engagedHero.uid, pos: engagedHero, hp: engagedHero.hp, maxHp: engagedHero.maxHp };
  } else if (epicTarget) {
    target = { kind: 'monster', id: epicTarget.id, pos: epicTarget, hp: epicTarget.hp, maxHp: epicTarget.maxHp, epic: true };
  } else if (campTarget) {
    target = { kind: 'monster', id: campTarget.id, pos: campTarget, hp: campTarget.hp, maxHp: campTarget.maxHp, epic: false };
  } else if (minion) {
    target = { kind: 'minion', id: String(minion.id), pos: minion, hp: minion.hp, maxHp: minion.maxHp };
  } else if (tower && covered && isTowerVulnerable(tower, sim.towers)) {
    target = { kind: 'tower', id: tower.id, pos: tower, hp: 1, maxHp: 1 };
  }

  if (target) {
    const targetDist = dist(bot, target.pos);
    const yaw = Math.atan2(target.pos.x - bot.x, target.pos.z - bot.z);

    let chosen: { state: MoveState; damage: number } | null = null;
    let whiff = false;

    if (nowMs >= mem.nextActionAtMs) {
      const key = `${target.kind}:${target.id}`;
      const isHero = target.kind === 'hero';
      const isEpic = target.kind === 'monster' && target.epic;
      if (mem.discKey !== key) {
        mem.discKey = key;
        mem.discOk = rng() >= skill.skillDiscipline; // true = this bot would waste skills on it
      }
      const skillsOk = isHero || isEpic || mem.discOk ||
        (isJungler && target.kind==='monster' && !nearestEnemy && target.hp>SKILL_U_DAMAGE);
      const tHpFrac = target.hp / Math.max(1, target.maxHp);

      let ultGood = true;
      if (mem.ultSmart === null) mem.ultSmart = rng() < skill.ultSmartness;
      if (mem.ultSmart) {
        if (isHero) {
          const enemiesNear = enemyHeroes.filter((h) => dist(bot, h) < 16).length;
          ultGood =
            target.hp <= ULTIMATE_O_DAMAGE * 1.2 ||
            enemiesNear >= 2 ||
            (hpFrac < 0.5 && tHpFrac < 0.75) ||
            nowMs - mem.fightStartAtMs > 4500;
        } else if (isEpic) {
          ultGood = tHpFrac <= 0.6;
        } else {
          ultGood = false;
        }
      }

      const ultimate = ultimateSpec(bot.fighterId,bot.formIndex,bot.subMode==='snakeman');
      // Two teammates are as good as ready: three strike harder than one, so the rage is kept for a while.
      if (bot.rage >= UNION.rage && isHero && hpFrac > 0.3 && sim.unionInSight(uid, nowMs)) {
        if (nowMs >= mem.unionAskAtMs) {
          mem.unionAskAtMs = nowMs + 900;
          const spot = sim.unionSpot(bot, target.pos, nowMs);
          if (spot.count >= 2) sim.callUnion(uid, nowMs);
        }
        if (nowMs > mem.unionHoldUntilMs + 14000) mem.unionHoldUntilMs = nowMs + 7000;
        if (nowMs < mem.unionHoldUntilMs) ultGood = false;
      }
      if (ccMods.canCast && bot.level >= 4 && bot.rage >= (ultimate.rageCost ?? 300) && nowMs >= mem.nextOAtMs &&
          target.kind!=='tower' && targetDist <= ultimateReach(ultimate) && skillsOk && ultGood) {
        mem.nextOAtMs = nowMs + 1000 * ultimateCooldownSeconds(ultimate,combatStats?.cdrPct ?? 0);
        mem.ultSmart = null;
        chosen = { state: 'ultimate_O', damage: ULTIMATE_O_DAMAGE };
      } else if (ccMods.canCast && nowMs >= mem.nextIAtMs && targetDist <= SKILL_I_RANGE && skillsOk) {
        mem.nextIAtMs = nowMs + Math.round(SKILL_I_CD_MS * cdrScale);
        chosen = { state: 'skill_I', damage: SKILL_I_DAMAGE };
      } else if (ccMods.canCast && nowMs >= mem.nextUAtMs && targetDist <= SKILL_U_RANGE && skillsOk) {
        mem.nextUAtMs = nowMs + Math.round(SKILL_U_CD_MS * cdrScale);
        chosen = { state: 'skill_U', damage: SKILL_U_DAMAGE };
      } else if (nowMs >= mem.nextAttackAtMs && targetDist <= ATTACK_RANGE) {
        mem.nextAttackAtMs = nowMs + ATTACK_INTERVAL_MS;
        chosen = { state: 'attack', damage: ATTACK_DAMAGE };
      }

      // last-hit discipline on minions (basic attacks only)
      if (chosen && chosen.state === 'attack' && target.kind === 'minion') {
        if (mem.lhKey !== key) {
          mem.lhKey = key;
          mem.lhPatient = rng() < skill.lastHitRate && skill.lastHitRate > 0.5;
          mem.lhTake = rng() < 0.35 + 0.65 * skill.lastHitRate;
          mem.lhWaitSinceMs = nowMs;
        }
        const killable = target.hp <= ATTACK_DAMAGE * 1.05;
        if (!killable && mem.lhPatient && sim.minions.some(m => m.team === bot.team && dist(m,target.pos) < 8) && target.hp > ATTACK_DAMAGE * 2.2 && nowMs - mem.lhWaitSinceMs < 1100) {
          mem.nextAttackAtMs = nowMs + 250; // hold the shot, let allies soften it
          chosen = null;
        } else if (killable && !mem.lhTake && nowMs - mem.lhWaitSinceMs < 700) {
          mem.nextAttackAtMs = nowMs + 700; // misses the window
          chosen = null;
        }
      }

      if (chosen && chosen.state !== 'attack' && isHero) {
        // aim error + the other bot's dodge decide whether a skill lands
        const tm = memory.get(sim.getHero(target.id) ?? {});
        const dodge = tm ? tm.skill.dodgeChance * 0.5 : 0;
        const hit = (1 - skill.skillWhiffChance) * (1 - dodge);
        if (rng() >= hit) {
          whiff = true;
          if (tm && rng() < 0.7) {
            tm.dodgeUntilMs = nowMs + 320;
            tm.dodgeDir = rng() < 0.5 ? 1 : -1;
          }
        }
      }
    }

    if (chosen) {
      mem.nextActionAtMs = nowMs + ACTION_STAGGER_MS * skill.actionStaggerMult * (0.85 + rng() * 0.35);
      mem.activeActionState = chosen.state;
      mem.activeActionUntilMs = nowMs + ACTION_POSE_HOLD_MS;
      if (chosen.state==='ultimate_O') {
        const spec=ultimateSpec(bot.fighterId,bot.formIndex,bot.subMode==='snakeman');
        const q=botUltimatePoint(spec,bot,target.pos);
        if (whiff) {
          q.x+=Math.cos(yaw)*(spec.radius+1);
          q.z-=Math.sin(yaw)*(spec.radius+1);
        }
        mem.activeActionUntilMs=nowMs;
        if (!sim.castUltimate(uid,q.x,q.z,nowMs)) mem.nextOAtMs=nowMs+500;
        return;
      }
      if (whiff) {
        hold(yaw + (rng() * 2 - 1) * 0.5, chosen.state);
        return;
      }
      hold(yaw + (rng() * 2 - 1) * skill.steeringNoiseRad * 0.15, chosen.state);
      // A ready Q/E follow-up turns the next basic attack into the empowered strike.
      const followReady = chosen.state === 'attack' && target.kind !== 'tower' ? readyFollowBand(bot.follow, nowMs) : null;
      if (followReady && followReady !== 'R') sim.botChainMove(uid, followReady, target.pos, nowMs);
      sim.handleAttackEntity(
        uid,
        target.kind,
        target.id,
        chosen.damage,
        chosen.state,
        nowMs,
        followReady ? followSlot(followReady) : chosen.state === 'attack' ? 'basic' : chosen.state,
        true
      );
      // Its Q and E run down a lane that everybody sees: every hero in it is struck, not only the one it was meant for.
      if (chosen.state === 'skill_U' || chosen.state === 'skill_I') {
        const dx = Math.sin(bot.facingYaw), dz = Math.cos(bot.facingYaw);
        for (const e of sim.heroes) {
          if (!e.alive || e.team === bot.team || (target.kind === 'hero' && e.uid === target.id)) continue;
          const x = e.x - bot.x, z = e.z - bot.z, along = x * dx + z * dz;
          if (along < 0 || along > BOT_REACH[chosen.state] + 0.6 || Math.abs(x * dz - z * dx) > BOT_LANE + 0.6) continue;
          sim.handleAttackEntity(uid, 'hero', e.uid, chosen.damage, chosen.state, nowMs, chosen.state, true);
        }
      }
      return;
    }

    if (nowMs < mem.activeActionUntilMs) {
      hold(yaw, mem.activeActionState);
      return;
    }

    if (targetDist > ATTACK_RANGE) {
      const approach =
        target.kind === 'monster' && !target.epic
          ? campApproachPoint(obstacles, bot, { x: (target.pos as { homeX?: number }).homeX ?? target.pos.x, z: (target.pos as { homeZ?: number }).homeZ ?? target.pos.z })
          : target.pos;
      moveTo(approach, target.kind === 'hero' ? 0.4 : 1);
      return;
    }

    if (target.kind === 'hero') {
      // strafe around the target instead of standing still
      if (nowMs >= mem.strafeFlipAtMs) {
        mem.strafeDir = mem.strafeDir === 1 ? -1 : 1;
        mem.strafeFlipAtMs = nowMs + 500 + rng() * 900;
      }
      const nx = (bot.x - target.pos.x) / Math.max(0.1, targetDist);
      const nz = (bot.z - target.pos.z) / Math.max(0.1, targetDist);
      const radial = clamp((targetDist - ATTACK_RANGE * 0.75) / 3, -0.6, 0.6);
      const dx = -nz * mem.strafeDir - nx * radial;
      const dz = nx * mem.strafeDir - nz * radial;
      moveDir(dx, dz, 0.7, 0.3, Infinity, yaw);
      return;
    }

    hold(yaw, 'idle');
    return;
  }

  // ---------------------------------------------------------------- no target: pick a goal
  // ambush: stay hidden in a bush after losing an enemy
  if (
    skill.bushPlay > 0 &&
    !siege &&
    !mem.ambush &&
    mem.lastEnemy &&
    nowMs - mem.lastEnemy.atMs < 6000 &&
    nowMs >= mem.nextAmbushRollAtMs
  ) {
    mem.nextAmbushRollAtMs = nowMs + 3000;
    if (rng() < skill.bushPlay) {
      const bush = findNearestBush(bot.x, bot.z, 12);
      if (bush) mem.ambush = { x: bush.x, z: bush.z, untilMs: nowMs + 2500 + rng() * 2000 };
    }
  }
  if (mem.ambush) {
    if (nowMs >= mem.ambush.untilMs) {
      mem.ambush = null;
    } else {
      if (dist(bot, mem.ambush) > 2.5) moveTo(mem.ambush);
      else hold(bot.facingYaw, 'idle');
      return;
    }
  }

  const walkOrPause = (goal: Point) => {
    if (nowMs < mem.hesitateUntilMs) {
      hold(bot.facingYaw, 'idle');
      return;
    }
    if (nowMs >= mem.nextHesitateRollAtMs) {
      mem.nextHesitateRollAtMs = nowMs + 500;
      if (rng() < skill.hesitationPerSec * 0.5) {
        mem.hesitateUntilMs = nowMs + 180 + rng() * 520;
        hold(bot.facingYaw, 'idle');
        return;
      }
    }
    moveTo(goal);
  };

  if (campGoal) {
    walkOrPause(campGoal);
    return;
  }

  if (mem.role === 'roam' && !siege) {
    const order: BotRole[] = ['bot', 'mid', 'top'];
    if(bot.level>=3 && skill.gankAwareness>.35){
      const period=32000-14000*skill.gankAwareness;
      const preferred=order[Math.floor(nowMs/period)%order.length];
      order.unshift(preferred);
    }
    let buddy: SimHero | null = null;
    for (const r of order) {
      buddy = allyHeroes.find((a) => a.uid !== bot.uid && teamRoles?.get(a.uid) === r) ?? null;
      if (buddy) break;
    }
    if (buddy) {
      const bd = dist(bot, buddy);
      if (bd > 8) {
        walkOrPause({
          x: buddy.x + (fountain.x - buddy.x) * (4 / Math.max(1, dist(buddy, fountain))),
          z: buddy.z + (fountain.z - buddy.z) * (4 / Math.max(1, dist(buddy, fountain))),
        });
      } else {
        hold(bot.facingYaw, 'idle');
      }
      return;
    }
  }

  const lane = siege ?? (mem.role === 'top' || mem.role === 'mid' || mem.role === 'bot' ? mem.role : 'mid');
  const path = getLaneWaypoints(bot.team, lane);
  if (mem.walkLane !== lane) {
    // Another lane than before: join it where it is nearest, and never walk back to a step already passed.
    let near = Infinity;
    path.forEach((p, i) => {
      const d = dist(bot, p);
      if (d < near) {
        near = d;
        mem.waypoint = i;
      }
    });
    const at = path[mem.waypoint];
    const on = path[mem.waypoint + 1];
    if (on && (on.x - at.x) * (bot.x - at.x) + (on.z - at.z) * (bot.z - at.z) > 0) mem.waypoint += 1;
    mem.walkLane = lane;
  }
  const wp = path[Math.min(mem.waypoint, path.length - 1)];
  const nextWp = mem.waypoint < path.length - 1 ? path[mem.waypoint + 1] : null;
  const wpDist = dist(bot, wp);
  const passedWp =
    nextWp !== null &&
    wpDist < 16 &&
    (nextWp.x - wp.x) * (bot.x - wp.x) + (nextWp.z - wp.z) * (bot.z - wp.z) > 0;
  if ((wpDist < 6.0 || passedWp) && mem.waypoint < path.length - 1) mem.waypoint += 1;
  if (tower && !covered && dist(bot, tower) < tower.range + 4) {
    hold(bot.facingYaw, 'idle');
  } else {
    walkOrPause(path[mem.waypoint]);
  }
}
