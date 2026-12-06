import * as THREE from 'three';
import type { LoadedAssets } from './AssetManager';
import { buildCharacterRig, type FighterRig } from './CharacterRigBuilder';
import { getActiveArenaRadius } from './Arena';
import type { VFXManager } from './VFXManager';
import type { SoundManager } from './SoundManager';
import type { ProjectileManager } from './ProjectileManager';
import type { LoadedVrmAvatar } from './VRMCharacterLoader';
import type { LoadedUniversalAvatar } from './UniversalAnimeModelLoader';
import {
  FIGHTER_CATALOG,
  SKILL_VARIANTS,
  SKIN_CATALOG,
  computeEquippedRuneTotals,
  getScrollById,
  normalizeRuneSlots,
  type ComputedRuneTotals,
  type ScrollSlot,
} from '../../shared/economyCatalog';
import {
  getCustomSkillById,
  type CustomSkillBinding,
  type CustomSkillSpec,
} from '../../shared/customSkillsCatalog';
import {
  COMBO_FINISHER_MIN_HITS,
  COMBO_MOVES,
  MAX_RAGE,
  canTransformToForm,
  canUseConditionalSkill,
  evaluateHpThresholds,
  getActiveFormSkills,
  getFilledRageBars,
  getFormHpBonusPct,
  getSkillRageCost,
  toggleGear4SubMode,
  type ComboMoveId,
} from './combatRules';
import { ElasticLimbController } from './ElasticLimbRenderer';
import type {
  CharacterSpec,
  ConditionalSkillId,
  FighterHudState,
  FighterState,
  FormSpec,
  Gear4SubMode,
  SkillSlot,
  SkillSpec,
} from './types';

export type SkillMotionStyle =
  | 'standard'
  | 'gatling_storm'
  | 'thumb_blow_giant'
  | 'thumb_blow_corkscrew'
  | 'giant_leg_axe'
  | 'twin_bazooka'
  | 'rocket_slingshot'
  | 'corkscrew_rifle'
  | 'soru_blink'
  | 'thunder_bagua_blitz'
  | 'sky_meteor_drop'
  | 'handstand_spin'
  | 'vertical_split_kick'
  | 'spin_tornado'
  | 'roar_mouth_beam'
  | 'overhead_cleave'
  | 'flurry_kick';

export interface ActiveAttackData {
  label: string;
  isSkill: boolean;
  isUltimate: boolean;
  skillSlot?: SkillSlot;
  skillSpec?: SkillSpec;
  comboMoveId?: ComboMoveId;
  motionStyle: SkillMotionStyle;
  blinkExecuted?: boolean;
  diveExecuted?: boolean;
  damage: number;
  range: number;
  knockback: number;
  launchY: number;
  guardDamage: number;
  hakiGain: number;
  unblockable: boolean;
  guardBreak: boolean;
  superArmor: boolean;
  burn: boolean;
  hakiLightning: boolean;
  groundSlam: boolean;
  groundSlamTriggered: boolean;
  hitstopKey: 'light' | 'heavy' | 'skill' | 'ultimate';
  startupSec: number;
  activeSec: number;
  recoverySec: number;
  elapsed: number;
  hitsRemaining: number;
  hitInterval: number;
  nextHitTime: number;
  didHitEnemy: boolean;
  projectileFired: boolean;
  reflectsProjectiles: boolean;
  limbStretch: 'rightArm' | 'leftArm' | 'bothArms' | 'rightLeg' | 'leftLeg' | 'none';
  strikeSide?: 1 | -1 | 0;
  isGatlingStorm?: boolean;
  gatlingHitIndex?: number;
  gatlingTotalHits?: number;
  gatlingFinisherTriggered?: boolean;
  lastStormTraumaTime?: number;
  disableComboProration?: boolean;
}

export interface FighterCallbacks {
  onFloatingText: (
    worldPos: THREE.Vector3,
    text: string,
    color: string,
    scale?: number,
    subtext?: string
  ) => void;
  onBanner: (title: string, subtitle: string, accent: string) => void;
  onCameraZoom: (pos: THREE.Vector3, yaw: number, duration: number, dist?: number) => void;
  onCameraTrauma: (amount: number) => void;
  onImpactFrame: (mode: 'invert' | 'bw', durationMs: number) => void;
  onPropImpact: (pos: THREE.Vector3, radius: number, damage: number) => void;
  onGroundImpact?: (pos: THREE.Vector3, scale: number, glowHex: number) => void;
  onTriggerUltimateCinematic?: (
    casterSlot: 1 | 2,
    skillName: string,
    subtitle: string,
    accent: string
  ) => void;
  onTriggerTsunami?: (durationSec: number) => void;
  onAwakeningChanged?: (slot: 1 | 2, awakened: boolean) => void;
  onFormChanged?: (slot: 1 | 2) => void;
  onLogInput?: (slot: 1 | 2, keys: string, label: string) => void;
}

const _fwd = new THREE.Vector3();
const _tmpOrigin = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpShotDir = new THREE.Vector3();
const _tmpImpact = new THREE.Vector3();
const _tmpCrack = new THREE.Vector3();
const _tmpAuraPos = new THREE.Vector3();
const _tmpAuraVel = new THREE.Vector3();
const _axisY = new THREE.Vector3(0, 1, 0);

function classifySkillMotionStyle(
  charId: CharacterSpec['id'],
  formIndex: number,
  subMode: Gear4SubMode,
  slot: SkillSlot | undefined,
  condId: ConditionalSkillId | undefined,
  skill: SkillSpec
): SkillMotionStyle {
  const t = skill.type;

  if (charId === 'luffy') {
    if (formIndex === 2 && slot === 'O_ult') return 'gatling_storm'; // Elephant Roc Gatling (24 colossal fists!)
    if (slot === 'U_neutral' || t.includes('gatling')) return 'gatling_storm';
    if (condId === 'P_desperation') return 'spin_tornado';
    if (condId === 'Y_awakened') return 'thumb_blow_giant';
    if (condId === 'F_finisher') return 'twin_bazooka';

    if (formIndex === 2) {
      // Gear 3 (Bone Balloon) canonical moveset
      if (slot === 'W_U') return 'thumb_blow_giant'; // Elephant Gun
      if (slot === 'S_U') return 'giant_leg_axe'; // Gigant Axe
      if (slot === 'S_I') return 'thumb_blow_corkscrew'; // Gigant Rifle
      if (slot === 'I_neutral') return 'twin_bazooka'; // Grizzly Magnum
      if (slot === 'W_I') return 'sky_meteor_drop'; // Thor Elephant Gun
    }

    if (slot === 'O_ult') {
      if (formIndex === 1) return 'soru_blink'; // Jet Shell & Red Hawk Overdrive
      if (formIndex === 3 && subMode === 'snakeman') return 'corkscrew_rifle'; // King Cobra
      if (formIndex === 4) return 'sky_meteor_drop'; // Bajrang Gun descending from the heavens
      return 'thumb_blow_giant'; // Red Roc, King Kong Gun
    }

    if (t.includes('soru') || t.includes('teleport')) return 'soru_blink';
    if (t.includes('rocket') || t.includes('dropkick')) return 'rocket_slingshot';
    if (t.includes('whip') || skill.spin) return 'spin_tornado';
    if (t.includes('axe') || t.includes('stomp') || (t.includes('stamp') && formIndex !== 1)) {
      return 'giant_leg_axe';
    }
    if (t.includes('jet_aerial_stamp')) return 'sky_meteor_drop';
    if (t.includes('kaminari') || t.includes('throw_lightning')) return 'sky_meteor_drop';
    if (t.includes('bazooka') || t.includes('palm') || t.includes('twin') || t.includes('bounce_wall')) {
      return 'twin_bazooka';
    }
    if (t.includes('rifle') || t.includes('red_hawk') || t.includes('conqueror_ground_slam')) {
      return 'corkscrew_rifle';
    }
    if (t.includes('python') || t.includes('cannon') || t.includes('compressed')) {
      return 'roar_mouth_beam';
    }
    if (t.includes('conqueror_dash_punch')) return 'thunder_bagua_blitz';
    return 'standard';
  }

  if (charId === 'zoro') {
    if (condId === 'P_desperation') return 'thunder_bagua_blitz';
    if (condId === 'Y_awakened') return 'roar_mouth_beam';
    if (condId === 'F_finisher') return 'thunder_bagua_blitz';
    if (slot === 'O_ult') {
      if (formIndex === 1) return 'spin_tornado'; // Asura: Dead Man's Game 9-blade storm
      if (formIndex === 2) return 'sky_meteor_drop'; // King of Hell: Dragon Damnation overhead plunge
      return 'thunder_bagua_blitz'; // Sanzen Sekai
    }

    if (t.includes('iaijutsu') || t.includes('counter_slash')) return 'soru_blink';
    if (t.includes('tornado') || t.includes('vortex')) return 'spin_tornado';
    if (t.includes('cross_dash') || t.includes('dead_mans_game') || t.includes('flame_cross')) {
      return 'thunder_bagua_blitz';
    }
    if (t.includes('ground_eruption')) return 'sky_meteor_drop';
    if (
      t.includes('crescent') ||
      t.includes('wave') ||
      t.includes('green_arc') ||
      t.includes('dragon_slash')
    ) {
      return 'roar_mouth_beam';
    }
    return 'overhead_cleave';
  }

  if (charId === 'sanji') {
    if (condId === 'P_desperation') return 'handstand_spin';
    if (condId === 'Y_awakened') return 'vertical_split_kick';
    if (condId === 'F_finisher') return 'sky_meteor_drop';
    if (slot === 'O_ult') {
      if (formIndex === 0) return 'flurry_kick'; // Spectre Full Course
      if (formIndex === 1) return 'spin_tornado'; // Diable Hell Memories Finale
      return 'sky_meteor_drop'; // Ifrit Jambe Boeuf Burst
    }

    if (t.includes('invisible_teleport')) return 'soru_blink';
    if (t.includes('handstand') || t.includes('fire_vortex') || t.includes('spinning_kick')) {
      return 'handstand_spin';
    }
    if (
      t.includes('aerial') ||
      t.includes('meteor') ||
      t.includes('fire_wave_kick') ||
      t.includes('fire_kick_rain')
    ) {
      return 'sky_meteor_drop';
    }
    if (t.includes('dash_kick') || t.includes('dash_flurry')) return 'thunder_bagua_blitz';
    if (
      t.includes('vertical') ||
      t.includes('neck_kick') ||
      t.includes('grill_cross') ||
      t.includes('inferno')
    ) {
      return 'vertical_split_kick';
    }
    return 'flurry_kick';
  }

  if (charId === 'kaido') {
    if (condId === 'P_desperation') return 'spin_tornado';
    if (condId === 'Y_awakened') return 'thunder_bagua_blitz';
    if (condId === 'F_finisher') return 'sky_meteor_drop';
    if (slot === 'O_ult') {
      if (formIndex === 1) return 'thunder_bagua_blitz'; // Death Destroyer Thunder Bagua
      if (formIndex === 2) return 'roar_mouth_beam'; // Tatsumaki Kaifu & Bolo Breath
      return 'sky_meteor_drop'; // Ragnaraku & Shoryu Kaen Hakke
    }

    if (t.includes('counter_slam')) return 'soru_blink';
    if (t.includes('lightning_dash') || t.includes('magma_ram') || t.includes('conqueror_crush')) {
      return 'thunder_bagua_blitz';
    }
    if (t.includes('aerial_kanabo') || t.includes('sky_magma')) return 'sky_meteor_drop';
    if (t.includes('tornado') || t.includes('tail_whirlwind') || t.includes('colossal_fire_arc')) {
      return 'spin_tornado';
    }
    if (t.includes('beam') || t.includes('cannon') || t.includes('wind_blades')) {
      return 'roar_mouth_beam';
    }
    return 'overhead_cleave';
  }

  // Whitebeard, Marco, Doflamingo & 16 Commercial Roster Fighters (Tier C -> SSS+)
  const arch = FIGHTER_CATALOG[charId]?.visual.rigArchetype ?? 'luffy';
  if (charId === 'whitebeard_quake' && slot === 'O_ult') {
    return formIndex === 0 ? 'overhead_cleave' : 'sky_meteor_drop';
  }
  if (charId === 'marco_phoenix' && slot === 'O_ult') {
    return formIndex === 0 ? 'thunder_bagua_blitz' : formIndex === 1 ? 'spin_tornado' : 'sky_meteor_drop';
  }
  if (charId === 'doflamingo_string' && slot === 'O_ult') {
    return formIndex === 0 ? 'roar_mouth_beam' : formIndex === 1 ? 'spin_tornado' : 'flurry_kick';
  }
  if (slot === 'O_ult' || condId === 'P_desperation' || t.includes('island_scale_ult') || t.includes('awakened_island_ult')) {
    if (formIndex >= 1) {
      return arch === 'zoro' ? 'spin_tornado' : 'sky_meteor_drop';
    }
    return arch === 'zoro' ? 'thunder_bagua_blitz' : arch === 'sanji' ? 'flurry_kick' : 'overhead_cleave';
  }
  if (t.includes('gatling')) {
    return arch === 'sanji' ? 'flurry_kick' : 'gatling_storm';
  }
  if (t.includes('soru') || t.includes('teleport')) return 'soru_blink';
  if (t.includes('wide_sweep') || t.includes('tornado')) return 'spin_tornado';
  if (t.includes('dash_punch') || t.includes('blitz')) return 'thunder_bagua_blitz';
  if (t.includes('ground_slam')) return 'sky_meteor_drop';
  if (t.includes('beam') || t.includes('wave') || t.includes('crescent') || t.includes('dragon_slash')) return 'roar_mouth_beam';
  return arch === 'sanji' ? 'vertical_split_kick' : 'overhead_cleave';
}

export class Fighter {
  public readonly slot: 1 | 2;
  public readonly spec: CharacterSpec;
  public readonly rig: FighterRig;

  public position = new THREE.Vector3();
  public velocity = new THREE.Vector3();
  public facingYaw = 0;

  public hp: number;
  public trailHp: number;
  public maxHp: number;
  public stamina: number;
  public maxStamina: number;
  public haki = 35;
  public readonly maxHaki = 100;

  // 3-Bar Rage Gauge (0..300), Fast Skill Energy (0..100) & Conditional Crisis Unlocks
  public rage = 100;
  public readonly maxRage = MAX_RAGE;
  public skillEnergy = 100;
  public readonly maxSkillEnergy = 100;
  public equippedSkinId = 'skin_default';
  public maxUnlockedFormTier = 99;
  public skill1Variant = { rangeMult: 1, damageMult: 1, cooldownMult: 1 };
  public skill2Variant = { rangeMult: 1, damageMult: 1, cooldownMult: 1 };
  private equippedRuneLevels: Record<string, number> = {};
  private unlockedRuneRings = 3;
  private equippedScrollIds: Partial<Record<ScrollSlot, string>> = {};
  public equippedCustomSkills: CustomSkillBinding[] = [];
  public customSkillCooldowns: Record<string, number> = {};
  public equippedComboTechs: string[] = [];
  public equippedRuneIds: (string | null)[] = normalizeRuneSlots([
    'rune_red_starter',
    null,
    'rune_purple_starter',
    null,
    'rune_green_starter',
    null,
  ]);
  public runeTotals: ComputedRuneTotals = computeEquippedRuneTotals(
    this.equippedRuneIds,
    this.equippedRuneLevels,
    this.unlockedRuneRings
  );
  public isAwakened = false;
  public desperationReady = false;
  public desperationUsed = false;

  public formIndex = 0;
  public subMode: Gear4SubMode = 'boundman';
  public state: FighterState = 'idle';
  public stateTimer = 0;

  public invulnTimer = 0;
  public hitFlashTimer = 0;
  public guardStartTimeMs = 0;
  public heavyChargeTime = 0;
  public dashTimer = 0;
  public dashDir = new THREE.Vector3();
  public stealthTimer = 0;
  public burnTimer = 0;
  public burnTickAcc = 0;
  public slowTimer = 0;
  public bleedTimer = 0;
  public bleedTickAcc = 0;
  public armorShredTimer = 0;
  public wetTimer = 0;
  public airJumpsLeft = 1;
  public walkCycle = 0;

  // Squash & Stretch spring
  public squashX = 1;
  public squashY = 1;
  private wasGrounded = true;

  // Combo & Combat Tracking
  public comboChain: ('J' | 'L')[] = [];
  private comboStrikeParity = 0;
  public comboResetTimer = 0;
  public comboHitCount = 0;
  public comboDamage = 0;
  public comboHitTimer = 0;
  public lastMoveLabel = 'Ready';
  public activeAttack: ActiveAttackData | null = null;
  public cooldowns: Record<SkillSlot, number> = {
    U_neutral: 0,
    W_U: 0,
    S_U: 0,
    I_neutral: 0,
    W_I: 0,
    S_I: 0,
    O_ult: 0,
  };

  // Match Stats
  public roundsWon = 0;
  public peakFormIndex = 0;
  public totalDamageDealt = 0;
  public maxCombo = 0;
  public timeSinceDamaged = 0;

  // Optional user-loaded .vrm or Universal (.vrm/.glb/.fbx) avatar override
  private customVrm: LoadedVrmAvatar | null = null;
  private customUniversal: LoadedUniversalAvatar | null = null;
  private vrmFormAura: THREE.Group | null = null;
  private vrmAuraRingMat: THREE.MeshBasicMaterial | null = null;
  private vrmAuraCloudMat: THREE.MeshStandardMaterial | null = null;
  private vrmAuraPuffs: THREE.Mesh[] = [];

  // Procedural Curved CatmullRomCurve3 Elastic Limbs + 24-Fist InstancedMesh Gatling Pool (Luffy)
  public readonly elasticLimbs: ElasticLimbController | null = null;

  // Aura ambient particle timer
  private auraTick = 0;

  constructor(
    slot: 1 | 2,
    spec: CharacterSpec,
    assets: LoadedAssets,
    private vfx: VFXManager,
    private sound: SoundManager,
    private projectiles: ProjectileManager,
    private cb: FighterCallbacks
  ) {
    this.slot = slot;
    this.spec = spec;
    this.maxHp = spec.baseStats.hp;
    this.hp = this.maxHp;
    this.trailHp = this.maxHp;
    this.maxStamina = spec.baseStats.stamina;
    this.stamina = this.maxStamina;

    this.rig = buildCharacterRig(spec.id, assets);
    if (spec.id === 'luffy') {
      this.elasticLimbs = new ElasticLimbController(this.rig);
    }
    this.rig.applyFormVisual(0, this.subMode);
    this.syncScale();
  }

  public attachCustomVrm(avatar: LoadedVrmAvatar | null): void {
    if (this.customVrm) {
      this.rig.root.remove(this.customVrm.container);
    }
    this.customVrm = avatar;
    if (avatar) {
      this.rig.bodyPivot.visible = false;
      this.rig.root.add(avatar.container);
      this.ensureVrmFormAura();
    } else if (!this.customUniversal) {
      this.rig.bodyPivot.visible = true;
    }
    this.updateVrmFormAura(0);
    this.syncScale();
  }

  public attachUniversalAvatar(avatar: LoadedUniversalAvatar | null): void {
    if (this.customUniversal) {
      this.rig.root.remove(this.customUniversal.container);
    }
    this.customUniversal = avatar;
    if (avatar) {
      this.rig.bodyPivot.visible = false;
      this.rig.root.add(avatar.container);
      this.ensureVrmFormAura();
    } else if (!this.customVrm) {
      this.rig.bodyPivot.visible = true;
    }
    this.updateVrmFormAura(0);
    this.syncScale();
  }

  private ensureVrmFormAura(): void {
    if (this.vrmFormAura) return;
    const aura = new THREE.Group();
    aura.visible = false;

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xfef08a,
      emissiveIntensity: 0.45,
      roughness: 0.42,
      metalness: 0.05,
      transparent: true,
      opacity: 0.9,
    });

    // Floating Hagoromo cloud-ribbon arc behind the VRM shoulders (iconic Gear 4 & Gear 5!)
    const arcGeo = new THREE.TorusGeometry(0.92, 0.085, 8, 22, Math.PI * 1.42);
    const arc = new THREE.Mesh(arcGeo, cloudMat);
    arc.position.set(0, 1.86, -0.22);
    arc.rotation.z = -Math.PI * 0.21;
    arc.rotation.x = 0.22;
    aura.add(arc);

    // Outer Haki / Aura ground halo ring
    const ringGeo = new THREE.TorusGeometry(1.12, 0.036, 6, 28);
    ringGeo.rotateX(Math.PI / 2);
    const groundRing = new THREE.Mesh(ringGeo, ringMat);
    groundRing.position.y = 0.09;
    aura.add(groundRing);

    // Orbiting steam / Nika cloud puffs
    const puffGeo = new THREE.IcosahedronGeometry(0.16, 1);
    const puffs: THREE.Mesh[] = [];
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      aura.add(puff);
      puffs.push(puff);
    }

    this.vrmFormAura = aura;
    this.vrmAuraRingMat = ringMat;
    this.vrmAuraCloudMat = cloudMat;
    this.vrmAuraPuffs = puffs;
    this.rig.root.add(aura);
  }

  private updateVrmFormAura(elapsed: number): void {
    if (!this.vrmFormAura) return;
    const show = this.hasCustomVrm && this.formIndex > 0 && this.state !== 'ko';
    this.vrmFormAura.visible = show;
    if (!show) return;

    const accentHex = this.getFormAccentHex();
    const isGear5 = this.spec.id === 'luffy' && this.formIndex === 4;
    const isGear4 = this.spec.id === 'luffy' && this.formIndex === 3;
    const isGear2 = this.spec.id === 'luffy' && this.formIndex === 1;

    if (this.vrmAuraRingMat) {
      this.vrmAuraRingMat.color.setHex(accentHex);
    }
    if (this.vrmAuraCloudMat) {
      if (isGear5) {
        this.vrmAuraCloudMat.color.setHex(0xffffff);
        this.vrmAuraCloudMat.emissive.setHex(0xfef08a);
        this.vrmAuraCloudMat.emissiveIntensity = 0.58;
      } else if (isGear4) {
        this.vrmAuraCloudMat.color.setHex(0x1e0826);
        this.vrmAuraCloudMat.emissive.setHex(accentHex);
        this.vrmAuraCloudMat.emissiveIntensity = 0.55;
      } else if (isGear2) {
        this.vrmAuraCloudMat.color.setHex(0xffe4e6);
        this.vrmAuraCloudMat.emissive.setHex(0xfb7185);
        this.vrmAuraCloudMat.emissiveIntensity = 0.35;
      } else {
        this.vrmAuraCloudMat.color.setHex(0x18181b);
        this.vrmAuraCloudMat.emissive.setHex(accentHex);
        this.vrmAuraCloudMat.emissiveIntensity = 0.48;
      }
    }

    this.vrmAuraPuffs.forEach((puff, idx) => {
      const ang = (idx / this.vrmAuraPuffs.length) * Math.PI * 2 + elapsed * 2.2;
      const rad = 0.85 + Math.sin(elapsed * 3.1 + idx) * 0.14;
      puff.position.set(
        Math.cos(ang) * rad,
        1.15 + Math.sin(elapsed * 2.8 + idx * 1.1) * 0.45,
        Math.sin(ang) * rad - 0.08
      );
      const puffScale = 0.72 + Math.sin(elapsed * 4.5 + idx) * 0.2;
      puff.scale.setScalar(puffScale);
    });
  }

  public setEquippedSkin(skinId: string): void {
    const nextSkin = skinId || 'skin_default';
    const changed = this.equippedSkinId !== nextSkin;
    this.equippedSkinId = nextSkin;
    this.rig.applySkinOverride?.(this.equippedSkinId);
    if (changed) {
      this.cb.onFormChanged?.(this.slot);
    }
  }

  public setSkillVariants(v1Id: string, v2Id: string): void {
    const v1 = SKILL_VARIANTS.find((v) => v.id === v1Id && v.slot === 1);
    const v2 = SKILL_VARIANTS.find((v) => v.id === v2Id && v.slot === 2);
    this.skill1Variant = v1
      ? { rangeMult: v1.rangeMult, damageMult: v1.damageMult, cooldownMult: v1.cooldownMult }
      : { rangeMult: 1, damageMult: 1, cooldownMult: 1 };
    this.skill2Variant = v2
      ? { rangeMult: v2.rangeMult, damageMult: v2.damageMult, cooldownMult: v2.cooldownMult }
      : { rangeMult: 1, damageMult: 1, cooldownMult: 1 };
  }

  private recomputeMaxHp(keepGain: boolean): number {
    const prevMax = Math.max(1, this.maxHp);
    const pct = getFormHpBonusPct(this.formIndex);
    const baseAndRunes = this.spec.baseStats.hp + this.runeTotals.hpBonus;
    const nextMax = Math.max(400, Math.round(baseAndRunes * (1 + pct / 100)));
    const delta = nextMax - prevMax;
    this.maxHp = nextMax;
    if (keepGain) {
      if (delta > 0) {
        this.hp = Math.min(nextMax, this.hp + delta);
        this.trailHp = Math.min(nextMax, Math.max(this.trailHp, this.hp));
      } else if (delta < 0) {
        this.hp = Math.min(this.hp, nextMax);
        this.trailHp = Math.min(this.trailHp, nextMax);
      }
    } else {
      const ratio = this.hp / prevMax;
      this.hp = Math.min(nextMax, Math.max(1, Math.round(nextMax * ratio)));
      this.trailHp = Math.max(
        this.hp,
        Math.min(nextMax, Math.round((this.trailHp / prevMax) * nextMax))
      );
    }
    return pct;
  }

  public setEquippedRunes(
    runeIds?: readonly (string | null)[] | null,
    runeLevels?: Record<string, number>,
    unlockedRings?: number
  ): void {
    if (runeIds !== undefined) {
      this.equippedRuneIds = normalizeRuneSlots(runeIds);
    }
    if (runeLevels !== undefined) {
      this.equippedRuneLevels = { ...runeLevels };
    }
    if (unlockedRings !== undefined) {
      this.unlockedRuneRings = unlockedRings;
    }
    this.runeTotals = computeEquippedRuneTotals(
      this.equippedRuneIds,
      this.equippedRuneLevels,
      this.unlockedRuneRings
    );
    this.recomputeMaxHp(false);
  }

  public setEquippedScrolls(map?: Partial<Record<ScrollSlot, string>> | null): void {
    this.equippedScrollIds = map ? { ...map } : {};
  }

  public setEquippedCustomSkills(bindings?: readonly CustomSkillBinding[] | null): void {
    this.equippedCustomSkills = Array.isArray(bindings)
      ? bindings.map((b) => ({ skillId: b.skillId, keyCode: b.keyCode }))
      : [];
  }

  public setEquippedComboTechs(techIds?: readonly string[] | null): void {
    this.equippedComboTechs = Array.isArray(techIds) ? [...techIds] : [];
  }

  public get effectiveCombatStats() {
    const base = FIGHTER_CATALOG[this.spec.id]?.combatStats ?? FIGHTER_CATALOG.luffy.combatStats;
    const r = this.runeTotals;
    const atkFactor = (base.attackPower / 118) * (1 + r.attackPct / 100);
    const pct = getFormHpBonusPct(this.formIndex);
    return {
      maxHp: Math.max(400, Math.round((this.spec.baseStats.hp + r.hpBonus) * (1 + pct / 100))),
      attackMult: Number(atkFactor.toFixed(3)),
      defensePct: Math.min(55, base.defensePct + r.defensePct),
      moveSpeedMult: (1 + r.moveSpeedPct / 100),
      critRatePct: Math.min(85, base.critRatePct + r.critRatePct),
      critDamageMult: Number((base.critDamageMult + r.critDamagePct / 100).toFixed(2)),
      rageGainMult: Number((base.rageGainMult * (1 + r.rageGainPct / 100)).toFixed(3)),
      cooldownHastePct: Math.min(45, base.cooldownHastePct + r.cooldownHastePct),
      lifestealPct: r.lifestealPct,
      critPassive: base.critPassive,
    };
  }

  public get hasCustomVrm(): boolean {
    return this.customVrm !== null || this.customUniversal !== null;
  }

  public get currentForm(): FormSpec {
    return this.spec.forms[this.formIndex] ?? this.spec.forms[0];
  }

  public get activeSkills(): Record<SkillSlot, SkillSpec> {
    const base = getActiveFormSkills(this.currentForm, this.subMode);
    if (
      !this.equippedScrollIds.W_U &&
      !this.equippedScrollIds.S_U &&
      !this.equippedScrollIds.S_I
    ) {
      return base;
    }
    const merged: Record<SkillSlot, SkillSpec> = { ...base };
    const scrollSlots: ScrollSlot[] = ['W_U', 'S_U', 'S_I'];
    for (const slot of scrollSlots) {
      const scrollId = this.equippedScrollIds[slot];
      if (!scrollId) continue;
      const scroll = getScrollById(scrollId);
      if (!scroll || scroll.fighterId !== this.spec.id || this.formIndex < scroll.minFormTier) {
        continue;
      }
      merged[slot] = {
        name: scroll.name,
        damage: scroll.damage,
        range: scroll.range,
        cd: Math.max(3, Math.min(6, scroll.cd)),
        tier: 'normal',
        rageCost: 0,
        type: scroll.type,
        hits: scroll.hits,
        burn: scroll.burn,
        hakiLightning: scroll.hakiLightning,
        guardBreak: scroll.guardBreak,
        aoeRadius: scroll.aoeRadius,
        knockback: scroll.knockback,
      };
    }
    return merged;
  }

  public get isGrounded(): boolean {
    const boundHover =
      this.spec.id === 'luffy' && this.formIndex === 3 && this.subMode === 'boundman';
    return this.position.y <= (boundHover ? 0.35 : 0.05) && this.velocity.y <= 0.1;
  }

  public get isBlocking(): boolean {
    return this.state === 'guard' || this.state === 'perfect_guard';
  }

  public isPerfectGuardWindow(nowMs: number, windowMs = 200): boolean {
    return this.isBlocking && nowMs - this.guardStartTimeMs <= windowMs;
  }

  public get comboFinisherReady(): boolean {
    return this.comboHitCount >= COMBO_FINISHER_MIN_HITS;
  }

  public addRage(amount: number): void {
    if (amount <= 0) return;
    const scaled = amount * this.effectiveCombatStats.rageGainMult;
    const prevBars = getFilledRageBars(this.rage);
    this.rage = Math.min(this.maxRage, this.rage + scaled);
    const nextBars = getFilledRageBars(this.rage);
    this.haki = Math.min(this.maxHaki, this.haki + scaled * 0.45);
    if (nextBars > prevBars) {
      this.cb.onFloatingText(
        this.position,
        nextBars === 3 ? 'MAX RAGE · 3 BARS!' : `RAGE BAR ${nextBars}/3!`,
        nextBars === 3 ? '#fef08a' : '#fb923c',
        nextBars === 3 ? 1.15 : 0.92
      );
    }
  }

  public checkAndTriggerHpThresholds(): void {
    const res = evaluateHpThresholds(
      this.hp,
      this.maxHp,
      this.isAwakened,
      this.desperationReady,
      this.desperationUsed
    );
    this.isAwakened = res.isAwakened;
    this.desperationReady = res.desperationReady;

    if (res.justAwakened) {
      this.vfx.spawnEnergyPillar(this.position, 0xf59e0b, 1.55, 14.5, 0.38);
      this.vfx.spawnHakiLightningBurst(this.position, 9, 0xf59e0b);
      this.sound.playTransformBurst(2);
      this.cb.onAwakeningChanged?.(this.slot, true);
      this.cb.onBanner(
        'THỨC TỈNH! · CRISIS AWAKENING',
        `${this.spec.name} · +15% DMG · 1.5X NỘ · MỞ SIÊU CHIÊU [Y]`,
        '#fbbf24'
      );
      this.cb.onFloatingText(this.position, 'THỨC TỈNH! (+15% DMG)', '#fde047', 1.28);
    }

    if (res.justUnlockedDesperation) {
      this.vfx.spawn3DLightningArcs(this.position, 6, 0xef4444, 1.25);
      this.cb.onBanner(
        'ĐƯỜNG CÙNG! · DESPERATION ART [P]',
        `${this.spec.name} · 0 NỘ · SÁT THƯƠNG CỰC ĐẠI (1 LẦN)!`,
        '#ef4444'
      );
      this.cb.onFloatingText(this.position, 'ĐƯỜNG CÙNG MỞ KHÓA [P]!', '#ef4444', 1.32);
    }
  }

  public resetForRound(spawnX: number, facingYaw: number, trainingMode: boolean): void {
    const prevFormIndex = this.formIndex;
    this.position.set(spawnX, 0, 0);
    this.velocity.set(0, 0, 0);
    this.facingYaw = facingYaw;
    this.formIndex = 0;
    this.recomputeMaxHp(false);
    this.hp = this.maxHp;
    this.trailHp = this.maxHp;
    this.stamina = this.maxStamina;
    this.haki = trainingMode ? 100 : 40;
    this.rage = trainingMode ? 300 : 100;
    this.skillEnergy = 100;
    this.isAwakened = false;
    this.desperationReady = false;
    this.desperationUsed = false;
    this.subMode = 'boundman';
    this.state = 'idle';
    this.stateTimer = 0;
    this.invulnTimer = 0;
    this.hitFlashTimer = 0;
    this.dashTimer = 0;
    this.stealthTimer = 0;
    this.burnTimer = 0;
    this.slowTimer = 0;
    this.bleedTimer = 0;
    this.armorShredTimer = 0;
    this.wetTimer = 0;
    this.heavyChargeTime = 0;
    this.comboChain = [];
    this.comboHitCount = 0;
    this.comboDamage = 0;
    this.lastMoveLabel = 'Ready';
    this.activeAttack = null;
    this.airJumpsLeft = this.spec.id === 'sanji' ? 4 : 1;
    (Object.keys(this.cooldowns) as SkillSlot[]).forEach((k) => {
      this.cooldowns[k] = 0;
    });
    this.customSkillCooldowns = {};

    this.elasticLimbs?.cancelAll();
    this.rig.applyFormVisual(0, this.subMode);
    if (this.equippedSkinId !== 'skin_default') {
      this.rig.applySkinOverride?.(this.equippedSkinId);
    }
    this.rig.setLimbStretch('none', 1);
    this.rig.setStealthOpacity(1);
    this.rig.bodyPivot.rotation.set(0, 0, 0);
    this.rig.bodyPivot.position.set(0, 0, 0);
    this.syncScale();
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.facingYaw;
    this.cb.onAwakeningChanged?.(this.slot, false);
    if (prevFormIndex !== 0) {
      this.cb.onFormChanged?.(this.slot);
    }
  }

  public refillAll(): void {
    this.hp = this.maxHp;
    this.trailHp = this.maxHp;
    this.stamina = this.maxStamina;
    this.haki = this.maxHaki;
    this.rage = this.maxRage;
    this.skillEnergy = this.maxSkillEnergy;
    this.isAwakened = false;
    this.desperationReady = false;
    this.desperationUsed = false;
    this.burnTimer = 0;
    this.slowTimer = 0;
    this.bleedTimer = 0;
    this.armorShredTimer = 0;
    this.wetTimer = 0;
    this.elasticLimbs?.cancelAll();
    (Object.keys(this.cooldowns) as SkillSlot[]).forEach((k) => {
      this.cooldowns[k] = 0;
    });
    this.customSkillCooldowns = {};
    this.cb.onAwakeningChanged?.(this.slot, false);
  }

  public syncScale(): void {
    const s = this.currentForm.multipliers.scale;
    this.rig.bodyPivot.scale.set(s * this.squashX, s * this.squashY, s * this.squashX);
    if (this.elasticLimbs) {
      this.elasticLimbs.group.scale.set(s * this.squashX, s * this.squashY, s * this.squashX);
    }
    const isLuffyBoundman =
      this.spec.id === 'luffy' && this.formIndex === 3 && this.subMode === 'boundman';
    const vrmXz = isLuffyBoundman ? s * 1.22 : s;
    const vrmY = isLuffyBoundman ? s * 1.12 : s;
    if (this.customVrm) {
      this.customVrm.container.scale.set(
        vrmXz * this.squashX,
        vrmY * this.squashY,
        vrmXz * this.squashX
      );
    }
    if (this.customUniversal) {
      this.customUniversal.container.scale.set(
        vrmXz * this.squashX,
        vrmY * this.squashY,
        vrmXz * this.squashX
      );
    }
    if (this.vrmFormAura) {
      this.vrmFormAura.scale.set(vrmXz, vrmY, vrmXz);
    }
  }

  public faceTarget(targetPos: THREE.Vector3): void {
    const dx = targetPos.x - this.position.x;
    const dz = targetPos.z - this.position.z;
    if (dx * dx + dz * dz > 0.01) {
      this.facingYaw = Math.atan2(dx, dz);
    }
  }

  public getForwardVector(out: THREE.Vector3): THREE.Vector3 {
    return out.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
  }

  public getFormAccentHex(): number {
    if (this.equippedSkinId && this.equippedSkinId !== 'skin_default') {
      const skin = SKIN_CATALOG.find((s) => s.id === this.equippedSkinId);
      if (skin?.visualOverride?.vfxPrimaryHex !== undefined) {
        return skin.visualOverride.vfxPrimaryHex;
      }
    }
    if (this.spec.id === 'luffy') {
      if (this.formIndex === 1) return 0xff6b81;
      if (this.formIndex === 2) return 0x9333ea;
      if (this.formIndex === 3) return this.subMode === 'snakeman' ? 0xf43f5e : 0xdc2626;
      if (this.formIndex === 4) return 0xfef9c3;
      return 0xf59e0b;
    }
    if (this.spec.id === 'zoro') {
      return this.formIndex === 1 ? 0xa855f7 : this.formIndex === 2 ? 0x22c55e : 0x34d399;
    }
    if (this.spec.id === 'sanji') {
      return this.formIndex === 2 ? 0x38bdf8 : this.formIndex === 1 ? 0xf97316 : 0xfbbf24;
    }
    if (this.spec.id === 'kaido') {
      // Kaido 4-tier: 3 = Flame Dragon Torch, 2 = Azure Dragon, 0..1 = Purple-Black Conqueror's Haki!
      return this.formIndex === 3 ? 0xf97316 : this.formIndex === 2 ? 0x0284c7 : 0x9333ea;
    }
    return FIGHTER_CATALOG[this.spec.id]?.visual.hakiLightningHex ?? 0xf59e0b;
  }

  public canAct(): boolean {
    return (
      this.state === 'idle' ||
      this.state === 'move' ||
      this.state === 'jump' ||
      this.state === 'guard'
    );
  }

  public canHitCancel(): boolean {
    if (!this.activeAttack) return false;
    return this.activeAttack.didHitEnemy && !this.activeAttack.isUltimate;
  }

  public tryJump(): boolean {
    if (
      this.state === 'hitstun' ||
      this.state === 'launched' ||
      this.state === 'knockdown' ||
      this.state === 'transform' ||
      this.state === 'ultimate' ||
      this.state === 'ko'
    ) {
      return false;
    }
    if (this.isGrounded) {
      this.velocity.y = this.spec.baseStats.jump;
      this.airJumpsLeft = this.spec.id === 'sanji' ? 3 : 0;
      this.state = 'jump';
      this.squashX = 0.84;
      this.squashY = 1.22;
      this.sound.playDash();
      this.vfx.spawnShockwave(this.position, 0xffffff, 0.5, 2.8, 0.22);
      return true;
    }
    if (this.airJumpsLeft > 0) {
      this.airJumpsLeft--;
      this.velocity.y = this.spec.baseStats.jump * 0.92;
      this.state = 'jump';
      this.squashX = 0.86;
      this.squashY = 1.18;
      this.sound.playDash();
      this.vfx.spawnShockwave(
        this.position,
        this.formIndex === 2 ? 0x38bdf8 : 0xffffff,
        0.5,
        3.4,
        0.24
      );
      if (this.spec.id === 'sanji') {
        this.cb.onFloatingText(this.position, 'SKY WALK!', '#38bdf8', 0.85);
      }
      return true;
    }
    return false;
  }

  public tryDash(moveDir: THREE.Vector3, opponentPos: THREE.Vector3): boolean {
    if (this.stamina < 16) return false;
    if (!this.canAct() && !this.canHitCancel()) return false;

    this.stamina = Math.max(0, this.stamina - 16);
    this.activeAttack = null;
    this.state = 'dash';
    this.dashTimer = 0.2;
    this.invulnTimer = Math.max(this.invulnTimer, 0.14);

    if (moveDir.lengthSq() > 0.04) {
      this.dashDir.copy(moveDir).normalize();
      this.facingYaw = Math.atan2(this.dashDir.x, this.dashDir.z);
    } else {
      this.faceTarget(opponentPos);
      this.getForwardVector(this.dashDir);
    }

    const dashConeOrigin = this.position.clone().add(new THREE.Vector3(0, 1.35, 0));
    this.vfx.spawnSonicCone(dashConeOrigin, this.facingYaw, this.getFormAccentHex(), 1.35, 18);
    if (this.spec.id === 'sanji' && this.formIndex === 2) {
      this.stealthTimer = 0.35;
      this.rig.setStealthOpacity(0.18);
      this.vfx.spawnFireExplosion(this.position, 0x38bdf8, 0.65);
    } else {
      this.vfx.spawnSteamOrNikaClouds(this.position, 4, this.getFormAccentHex(), 2.4);
    }
    this.sound.playDash();
    this.lastMoveLabel = 'Soru Dash';
    this.cb.onLogInput?.(this.slot, 'SHIFT', 'Soru Dash');
    return true;
  }

  public startGuard(nowMs: number): void {
    if (!this.canAct()) return;
    if (this.state !== 'guard') {
      this.guardStartTimeMs = nowMs;
      this.state = 'guard';
    }
  }

  public stopGuard(): void {
    if (this.state === 'guard' || this.state === 'perfect_guard') {
      this.state = this.isGrounded ? 'idle' : 'jump';
    }
  }

  public tryConquerorBurst(opponent: Fighter): boolean {
    if (this.haki < 35 || this.state === 'ko' || this.state === 'ultimate') return false;
    this.haki = Math.max(0, this.haki - 35);
    this.state = 'transform';
    this.stateTimer = 0.36;
    this.invulnTimer = 0.55;
    this.activeAttack = null;
    this.lastMoveLabel = "Conqueror's Burst";

    this.sound.playHakiClash();
    this.vfx.spawnHakiLightningBurst(this.position, 10, 0xdc2626);
    this.cb.onGroundImpact?.(this.position, 5.5, 0xdc2626);
    this.cb.onCameraTrauma(0.7);
    this.cb.onFloatingText(this.position, "CONQUEROR'S BURST!", '#ef4444', 1.25);
    this.cb.onLogInput?.(this.slot, 'U + I', "Conqueror's Haki Burst");

    const dist = this.position.distanceTo(opponent.position);
    if (dist < 10.5 && opponent.invulnTimer <= 0) {
      const push = opponent.position.clone().sub(this.position).setY(0).normalize();
      opponent.velocity.x = push.x * 22;
      opponent.velocity.z = push.z * 22;
      opponent.velocity.y = 7.5;
      opponent.state = 'launched';
      opponent.stateTimer = 0.65;
      opponent.activeAttack = null;
    }
    return true;
  }

  public tryTransform(
    targetTier: number,
    opponent: Fighter,
    trainingInfiniteHaki: boolean,
    bypassTierLock = false
  ): boolean {
    if (this.state === 'ko' || this.state === 'ultimate' || this.state === 'ringout') {
      return false;
    }
    const check = canTransformToForm(
      this.spec,
      targetTier,
      this.formIndex,
      this.haki,
      trainingInfiniteHaki,
      bypassTierLock ? 99 : this.maxUnlockedFormTier
    );
    if (!check.allowed || !check.form) {
      if (check.reason === 'tier_locked') {
        this.cb.onFloatingText(
          this.position,
          `MỞ KHÓA THỨC TỈNH CẤP ${targetTier + 1} TRONG TƯỚNG!`,
          '#a855f7',
          0.92
        );
      } else if (check.reason === 'insufficient_haki') {
        this.cb.onFloatingText(
          this.position,
          `NEED ${check.form?.hakiCost ?? 0} HAKI`,
          '#f59e0b',
          0.9
        );
      }
      return false;
    }

    const prevFormIndex = this.formIndex;
    this.formIndex = targetTier;
    const prevMaxHp = this.maxHp;
    const hpBonusPct = this.recomputeMaxHp(true);
    if (this.maxHp > prevMaxHp && hpBonusPct > 0 && targetTier > 0) {
      this.cb.onFloatingText(
        this.position,
        `+${hpBonusPct}% MÁU TỐI ĐA`,
        '#22c55e',
        1.05
      );
    }
    this.peakFormIndex = Math.max(this.peakFormIndex, targetTier);
    this.activeAttack = null;
    this.state = 'transform';
    this.stateTimer = targetTier === 0 ? 0.28 : 0.62;
    this.invulnTimer = 0.62;
    this.rig.applyFormVisual(this.formIndex, this.subMode);
    if (this.equippedSkinId !== 'skin_default') {
      this.rig.applySkinOverride?.(this.equippedSkinId);
    }
    this.updateVrmFormAura(0);
    this.syncScale();
    this.cb.onFormChanged?.(this.slot);
    this.lastMoveLabel = check.form.name;

    // Reset skill cooldowns on awakening so new form skills are ready immediately!
    (Object.keys(this.cooldowns) as SkillSlot[]).forEach((k) => {
      if (k !== 'O_ult') this.cooldowns[k] = 0;
    });

    const accent = this.getFormAccentHex();
    const accentCss = '#' + accent.toString(16).padStart(6, '0');

    if (targetTier === 0) {
      this.sound.stopGear5Drums();
      if (prevFormIndex > 0) {
        this.vfx.spawnSteamOrNikaClouds(this.position, 5, 0xe2e8f0, 2.2);
        this.cb.onFloatingText(this.position, 'BASE FORM', '#cbd5e1', 0.95);
        this.cb.onLogInput?.(this.slot, 'SHIFT+T', 'De-Transform');
      }
      return true;
    }

    this.sound.playTransformBurst(targetTier);
    this.cb.onCameraZoom(this.position, this.facingYaw, 0.72, 6.2);
    this.cb.onCameraTrauma(targetTier >= 3 ? 0.82 : 0.55);
    if (targetTier >= 3) {
      this.cb.onGroundImpact?.(this.position, 5.2, accent);
    }

    if (this.spec.id === 'luffy' && targetTier === 4) {
      this.sound.startGear5Drums();
      this.cb.onImpactFrame('invert', 95);
      this.vfx.spawnEnergyPillar(this.position, 0xfef08a, 3.1, 23, 0.72);
      this.vfx.spawnSteamOrNikaClouds(this.position, 14, 0xffffff, 5.2);
      this.vfx.spawnHakiLightningBurst(this.position, 10, 0xfef08a);
      this.cb.onBanner('GEAR 5 — SUN GOD NIKA!', 'NEW AWAKENED MOVESET UNLOCKED', '#fef08a');
    } else {
      if (targetTier >= 2) {
        this.cb.onImpactFrame('bw', 70);
      }
      this.vfx.spawnEnergyPillar(
        this.position,
        accent,
        1.8 + targetTier * 0.35,
        15 + targetTier * 2.5,
        0.58
      );
      this.vfx.spawnHakiLightningBurst(this.position, 8, accent);
      this.vfx.spawnSteamOrNikaClouds(this.position, 8, accent, 3.8);
      this.cb.onBanner(check.form.name.toUpperCase(), `${this.spec.name} · NEW FORM SKILLS`, accentCss);
    }

    this.cb.onLogInput?.(this.slot, `KEY ${targetTier + 1}`, check.form.name);

    const dist = this.position.distanceTo(opponent.position);
    if (dist < 8.5 && opponent.invulnTimer <= 0) {
      const push = opponent.position.clone().sub(this.position).setY(0).normalize();
      opponent.velocity.x += push.x * 13;
      opponent.velocity.z += push.z * 13;
      opponent.velocity.y = Math.max(opponent.velocity.y, 4.5);
    }
    return true;
  }

  public tryToggleGear4SubMode(): boolean {
    if (this.spec.id !== 'luffy' || this.formIndex !== 3) return false;
    this.subMode = toggleGear4SubMode(this.subMode);
    this.rig.applyFormVisual(this.formIndex, this.subMode);
    this.updateVrmFormAura(0);
    this.syncScale();
    this.cb.onFormChanged?.(this.slot);
    const subColor = this.subMode === 'snakeman' ? 0xf43f5e : 0xdc2626;
    this.vfx.spawnEnergyPillar(this.position, subColor, 2.2, 17, 0.5);
    this.vfx.spawnSteamOrNikaClouds(this.position, 8, subColor, 3.4);
    this.sound.playGear2Steam();
    const label =
      this.subMode === 'boundman'
        ? 'GEAR 4: BOUNDMAN MOVESET!'
        : 'GEAR 4: SNAKEMAN MOVESET!';
    this.lastMoveLabel = label;
    this.cb.onFloatingText(this.position, label, '#f43f5e', 1.2);
    this.cb.onLogInput?.(this.slot, 'R', label);
    return true;
  }

  public startComboMove(
    moveId: ComboMoveId,
    nextBtn: 'J' | 'L' | null,
    opponentPos: THREE.Vector3
  ): boolean {
    const isComboCancel =
      moveId === 'combo_jju_burst' ||
      moveId === 'combo_jjji_storm' ||
      moveId === 'combo_jlu_meteor';
    const canChain =
      this.state === 'attack' &&
      this.activeAttack &&
      this.activeAttack.elapsed >=
        this.activeAttack.startupSec + this.activeAttack.activeSec * (isComboCancel ? 0.25 : 0.5);

    if (!this.canAct() && !canChain && this.state !== 'dash') return false;

    this.faceTarget(opponentPos);
    const spec = COMBO_MOVES[moveId];
    const speedBoost = Math.max(0.72, 1 / Math.sqrt(this.currentForm.multipliers.speed));

    const maxChainLen = this.equippedComboTechs.includes('combo_6_hit')
      ? 6
      : this.equippedComboTechs.includes('combo_5_hit')
        ? 5
        : 4;

    if (isComboCancel) {
      this.comboChain = [];
      this.comboResetTimer = 0.65;
    } else if (nextBtn) {
      this.comboChain.push(nextBtn);
      if (this.comboChain.length >= maxChainLen) {
        this.comboChain = [];
      }
      this.comboResetTimer = 0.88;
    }

    this.getForwardVector(_fwd);
    const fwdSpeed =
      moveId === 'soru_dash_strike'
        ? 20
        : moveId === 'advancing_breaker' || moveId === 'combo_jju_burst'
          ? 17
          : moveId === 'light_4_finisher' || moveId === 'light_5_flurry' || moveId === 'light_6_apex'
            ? 13
            : 7.5;
    this.velocity.x = _fwd.x * fwdSpeed;
    this.velocity.z = _fwd.z * fwdSpeed;
    if (moveId === 'combo_jlu_meteor') {
      const actR = getActiveArenaRadius() - 1.5;
      this.position.set(
        THREE.MathUtils.clamp(opponentPos.x - _fwd.x * 1.4, -actR, actR),
        Math.max(this.position.y, 4.2),
        THREE.MathUtils.clamp(opponentPos.z - _fwd.z * 1.4, -actR, actR)
      );
      this.velocity.y = -11.5;
    } else if (moveId === 'combo_jju_burst') {
      this.velocity.y = 6.2;
    }

    // Alternate Left (-1) <-> Right (+1) on continuous combo strikes, and Twin Arms (0) on finishers!
    this.comboStrikeParity = (this.comboStrikeParity + 1) % 2;
    const isTwinFinisher =
      moveId === 'light_4_finisher' ||
      moveId === 'light_6_apex' ||
      moveId === 'heavy_2_smash' ||
      isComboCancel;
    const isLegMove =
      moveId === 'sky_launcher' ||
      moveId === 'guard_crusher' ||
      moveId === 'rising_counter_sweep';
    const sideSign: 1 | -1 = this.comboStrikeParity === 1 ? -1 : 1;
    const strikeSide: 1 | -1 | 0 = isTwinFinisher ? 0 : sideSign;

    const stretchLimb: ActiveAttackData['limbStretch'] =
      this.spec.id === 'luffy'
        ? isTwinFinisher
          ? 'bothArms'
          : isLegMove
            ? sideSign < 0
              ? 'leftLeg'
              : 'rightLeg'
            : sideSign < 0
              ? 'leftArm'
              : 'rightArm'
        : 'none';

    const groundSlam =
      moveId === 'heavy_2_smash' ||
      moveId === 'air_meteor_slam' ||
      moveId === 'haki_charged_unblockable' ||
      moveId === 'advancing_breaker' ||
      moveId === 'light_6_apex' ||
      moveId === 'combo_jlu_meteor';

    this.state = isComboCancel ? 'skill' : 'attack';
    this.lastMoveLabel = spec.label;
    this.activeAttack = {
      label: spec.label,
      isSkill: isComboCancel,
      isUltimate: false,
      comboMoveId: moveId,
      motionStyle: 'standard',
      damage: spec.baseDamage,
      range:
        spec.range +
        (this.spec.id === 'luffy' ? 0.9 : this.spec.id === 'kaido' ? 1.1 : 0.4),
      knockback: spec.knockback,
      launchY: spec.launchY,
      guardDamage: spec.guardDamage,
      hakiGain: spec.hakiGain,
      unblockable: Boolean(spec.unblockable),
      guardBreak:
        moveId === 'guard_crusher' ||
        moveId === 'advancing_breaker' ||
        moveId === 'combo_jjji_storm' ||
        moveId === 'light_6_apex' ||
        Boolean(spec.unblockable),
      superArmor:
        Boolean(spec.superArmor) || this.currentForm.multipliers.armor >= 0.35,
      burn:
        moveId === 'combo_jju_burst' ||
        moveId === 'combo_jlu_meteor' ||
        (this.spec.id === 'sanji' && this.formIndex >= 1),
      hakiLightning:
        moveId === 'light_6_apex' ||
        moveId === 'combo_jju_burst' ||
        moveId === 'combo_jjji_storm' ||
        Boolean(spec.unblockable) ||
        this.formIndex >= 2,
      groundSlam,
      groundSlamTriggered: false,
      hitstopKey: spec.hitstopKey,
      startupSec: spec.startupSec * speedBoost,
      activeSec: spec.activeSec,
      recoverySec: spec.recoverySec * speedBoost,
      elapsed: 0,
      hitsRemaining:
        moveId === 'combo_jjji_storm'
          ? 4
          : moveId === 'light_5_flurry' || moveId === 'combo_jju_burst'
            ? 2
            : 1,
      hitInterval: 0.065,
      nextHitTime: 0,
      didHitEnemy: false,
      projectileFired: false,
      reflectsProjectiles: false,
      limbStretch: stretchLimb,
      strikeSide,
    };

    // Trigger curved CatmullRomCurve3 elastic stretch on ALL Luffy combo strikes —
    // visibly alternating Left Fist -> Right Fist -> Left Fist -> Twin Bazooka!
    if (this.elasticLimbs && stretchLimb !== 'none') {
      const isQuickJab =
        moveId === 'light_1' ||
        moveId === 'light_2' ||
        moveId === 'light_3_rush' ||
        moveId === 'air_light_1' ||
        moveId === 'air_light_2' ||
        moveId === 'soru_dash_strike';
      const g3Scale =
        moveId === 'haki_charged_unblockable' || moveId === 'heavy_2_smash'
          ? 5.1
          : isQuickJab
            ? 2.6
            : 4.5;
      const reachDist = isQuickJab
        ? Math.min(6.4, this.activeAttack.range * 0.88)
        : Math.min(9.6, this.activeAttack.range * 0.94);

      this.elasticLimbs.triggerStretch(
        {
          limb: stretchLimb,
          reach: reachDist,
          startupSec: this.activeAttack.startupSec,
          activeSec: this.activeAttack.activeSec,
          recoverySec: Math.max(isQuickJab ? 0.16 : 0.24, this.activeAttack.recoverySec),
          giantScale:
            this.formIndex === 2
              ? g3Scale
              : moveId === 'haki_charged_unblockable'
                ? 2.1
                : isTwinFinisher
                  ? 1.42
                  : 1.12,
          hakiCoated: Boolean(spec.unblockable) || this.formIndex >= 2,
          flaming: this.isAwakened || this.formIndex === 1 || this.formIndex === 4,
          flameHex: this.formIndex === 4 ? 0xfef08a : 0xf97316,
          spin360: moveId === 'rising_counter_sweep',
          rearPullBazooka: isTwinFinisher,
          verticalAxeSlam: isLegMove && moveId === 'guard_crusher',
        },
        this.formIndex
      );
      this.sound.playRubberSnap();
    }

    const strikeOrigin = _tmpOrigin.copy(this.position).setY(this.position.y + 1.75);
    const accent = this.getFormAccentHex();
    const isHeavyCombo =
      spec.hitstopKey === 'heavy' ||
      isTwinFinisher ||
      moveId === 'soru_dash_strike' ||
      moveId === 'advancing_breaker';

    this.vfx.spawnComboPunchArc(strikeOrigin, this.facingYaw, strikeSide, accent, isHeavyCombo);

    // Extended Buyable Combo VFX (J×5, J×6, J+J+U, J+J+J+I, J+L+U)
    if (moveId === 'light_5_flurry') {
      this.vfx.spawnDragonSlashVortex(this.position, this.facingYaw, 0x38bdf8, accent);
      this.cb.onFloatingText(this.position, '5-HIT STORM [J×5]!', '#38bdf8', 1.05);
      this.cb.onLogInput?.(this.slot, 'J×5', '5-Hit Storm Flurry');
    } else if (moveId === 'light_6_apex') {
      this.vfx.spawnGalaxyImpactDome(opponentPos, 0xf59e0b, accent);
      this.cb.onGroundImpact?.(opponentPos, 4.6, 0xf59e0b);
      this.cb.onCameraTrauma(0.55);
      this.cb.onFloatingText(this.position, '6-HIT APEX [J×6]!', '#fbbf24', 1.22);
      this.cb.onLogInput?.(this.slot, 'J×6', '6-Hit Apex Crusher');
    } else if (moveId === 'combo_jju_burst') {
      this.vfx.spawnFireExplosion(opponentPos, 0xfb7185, 1.35);
      this.vfx.spawnEnergyPillar(this.position, 0xf97316, 2.0, 14, 0.42);
      this.vfx.spawnHakiLightningBurst(opponentPos, 9, 0xfb7185);
      this.cb.onCameraTrauma(0.48);
      this.cb.onFloatingText(this.position, 'COMBO CANCEL [J+J+U]!', '#fb7185', 1.18);
      this.cb.onLogInput?.(this.slot, 'J+J+U', 'Blazing Cancel Burst');
    } else if (moveId === 'combo_jjji_storm') {
      this.vfx.spawnConquerorSkySplit(this.position, opponentPos, 0xa855f7);
      this.vfx.spawnLightningCage(opponentPos, 0xa855f7);
      this.cb.onCameraTrauma(0.62);
      this.cb.onFloatingText(this.position, 'HAKI STORM [J+J+J+I]!', '#c084fc', 1.24);
      this.cb.onLogInput?.(this.slot, 'J+J+J+I', 'Conqueror Storm Cancel');
    } else if (moveId === 'combo_jlu_meteor') {
      this.vfx.spawnMeteorVolcanoRain(opponentPos, 0xf97316, 0xdc2626);
      this.cb.onGroundImpact?.(opponentPos, 4.8, 0xf97316);
      this.cb.onCameraTrauma(0.58);
      this.cb.onFloatingText(this.position, 'METEOR CANCEL [J+L+U]!', '#fb923c', 1.2);
      this.cb.onLogInput?.(this.slot, 'J+L+U', 'Aerial Meteor Cancel');
    }

    if (
      this.spec.id === 'zoro' ||
      this.spec.id === 'shanks_crimson' ||
      this.spec.id === 'roger_king' ||
      this.spec.id === 'law_surgeon' ||
      this.spec.id === 'brook_soul'
    ) {
      this.sound.playSwordSlash();
      this.vfx.spawnSlashArc3D(
        strikeOrigin,
        this.facingYaw,
        accent,
        isHeavyCombo ? 1.48 : 1.22,
        sideSign * 0.42
      );
    } else if (
      (this.spec.id === 'sanji' || this.spec.id === 'akainu_magma') &&
      (this.formIndex >= 1 || isHeavyCombo)
    ) {
      this.sound.playFireWhoosh();
      this.vfx.spawnSlashArc3D(
        strikeOrigin,
        this.facingYaw,
        accent,
        1.24,
        sideSign * -0.45
      );
    } else {
      this.sound.playPunchLight();
    }
    if (isHeavyCombo) {
      this.vfx.spawnSonicCone(strikeOrigin, this.facingYaw, accent, 1.32, 17);
    }

    const keyLabel =
      moveId === 'haki_charged_unblockable'
        ? 'HOLD L'
        : moveId === 'advancing_breaker'
          ? 'W + L'
          : moveId === 'rising_counter_sweep'
            ? 'S + L'
            : nextBtn ?? 'ATK';
    this.cb.onLogInput?.(this.slot, keyLabel, spec.label);
    return true;
  }

  public startSkill(
    slot: SkillSlot,
    opponentPos: THREE.Vector3,
    trainingInfiniteRage: boolean,
    trainingInfiniteCooldowns = false
  ): boolean {
    const canCancelTransform = this.state === 'transform' && this.stateTimer <= 0.48;
    if (!this.canAct() && !this.canHitCancel() && !canCancelTransform) return false;
    const skill = this.activeSkills[slot];
    if (!skill) return false;

    const isUlt = slot === 'O_ult';
    const rageCost = getSkillRageCost(slot, skill);

    // Enforce cooldown for Normal skills (and light cooldown on metered moves)
    if (!trainingInfiniteCooldowns && this.cooldowns[slot] > 0) {
      return false;
    }

    // Enforce 3-Bar Rage cost: Normal (0), EX (100 = 1 Bar), Super (200 = 2 Bars), Ultimate (300 = 3 Bars)
    if (!trainingInfiniteRage && rageCost > 0 && this.rage < rageCost) {
      const barsNeeded = Math.ceil(rageCost / 100);
      this.cb.onFloatingText(
        this.position,
        `CẦN ${barsNeeded} NẤC NỘ (${rageCost})`,
        '#f59e0b',
        0.95
      );
      return false;
    }

    // Sidegrade Skill Variant multipliers (0% Pay-to-Win: balanced range/damage/cooldown trade-offs!)
    const isSlot1Group = slot === 'U_neutral' || slot === 'W_U' || slot === 'S_U';
    const isSlot2Group = slot === 'I_neutral' || slot === 'W_I' || slot === 'S_I';
    const variant = isSlot1Group
      ? this.skill1Variant
      : isSlot2Group
        ? this.skill2Variant
        : { rangeMult: 1, damageMult: 1, cooldownMult: 1 };

    // Fast-regen Skill Energy gate for non-metered normal skills so Skill-Heavy Combat flows continuously!
    const energyCost = rageCost === 0 && !isUlt ? 22 : 0;
    if (!trainingInfiniteCooldowns && energyCost > 0 && this.skillEnergy < energyCost) {
      this.cb.onFloatingText(this.position, 'ĐANG HỒI NĂNG LƯỢNG KỸ NĂNG!', '#38bdf8', 0.88);
      return false;
    }

    if (!trainingInfiniteRage && rageCost > 0) {
      this.rage = Math.max(0, this.rage - rageCost);
    }
    if (!trainingInfiniteCooldowns && energyCost > 0) {
      this.skillEnergy = Math.max(0, this.skillEnergy - energyCost);
    }

    this.faceTarget(opponentPos);
    const effStats = this.effectiveCombatStats;
    const hasteMult = Math.max(0.55, 1 - effStats.cooldownHastePct / 100);
    if (trainingInfiniteCooldowns) {
      this.cooldowns[slot] = 0.22;
    } else if (isUlt) {
      this.cooldowns[slot] = Number((4.0 * hasteMult).toFixed(2));
    } else {
      const baseCd = skill.cd ?? (rageCost === 0 ? 3.2 : 1.8);
      this.cooldowns[slot] = Number((baseCd * variant.cooldownMult * hasteMult).toFixed(2));
    }

    const motionStyle = classifySkillMotionStyle(
      this.spec.id,
      this.formIndex,
      this.subMode,
      slot,
      undefined,
      skill
    );
    const isSnakemanSkyRain =
      this.spec.id === 'luffy' &&
      this.formIndex === 3 &&
      this.subMode === 'snakeman' &&
      slot === 'U_neutral';
    const isGear5BajrangUlt =
      isUlt && this.spec.id === 'luffy' && this.formIndex === 4;
    const isLuffyGatlingEx = motionStyle === 'gatling_storm';
    const isGear3GatlingUlt =
      isUlt && this.spec.id === 'luffy' && this.formIndex === 2;
    const hits = isGear3GatlingUlt
      ? 30
      : isSnakemanSkyRain
        ? 36
        : isLuffyGatlingEx
          ? 40
          : skill.hits
            ? Math.min(16, Math.max(3, Math.round(skill.hits / (isUlt ? 1 : 2))))
            : motionStyle === 'handstand_spin' || motionStyle === 'spin_tornado'
              ? 5
              : motionStyle === 'flurry_kick'
                ? isUlt
                  ? 10
                  : 6
                : 1;
    const isFlurry = hits > 1;

    this.getForwardVector(_fwd);
    const skillOrigin = _tmpOrigin.copy(this.position).setY(this.position.y + 1.85);
    const skillAccent = this.getFormAccentHex();
    const accentHex = '#' + skillAccent.toString(16).padStart(6, '0');

    // Tailor velocity & aerial physics to the exact anime skill motion!
    if (motionStyle === 'thunder_bagua_blitz') {
      this.velocity.x = _fwd.x * 34;
      this.velocity.z = _fwd.z * 34;
    } else if (motionStyle === 'rocket_slingshot') {
      this.velocity.x = _fwd.x * 4;
      this.velocity.z = _fwd.z * 4;
    } else if (motionStyle === 'sky_meteor_drop') {
      this.velocity.x = _fwd.x * 8.5;
      this.velocity.z = _fwd.z * 8.5;
      this.velocity.y = isUlt ? 13.5 : 16.5;
      this.vfx.spawnSkyWalkRings(
        this.position,
        this.spec.id === 'sanji' && this.formIndex === 2 ? 0x38bdf8 : skillAccent
      );
    } else if (motionStyle === 'overhead_cleave') {
      this.velocity.x = _fwd.x * 16;
      this.velocity.z = _fwd.z * 16;
      this.velocity.y = 7.2;
    } else if (motionStyle === 'handstand_spin' || motionStyle === 'spin_tornado') {
      this.velocity.x = _fwd.x * 11;
      this.velocity.z = _fwd.z * 11;
    } else if (isUlt && !isGear3GatlingUlt) {
      this.velocity.x = _fwd.x * 8;
      this.velocity.z = _fwd.z * 8;
      this.velocity.y = this.spec.id === 'luffy' ? 6.5 : 3.5;
    } else if (isSnakemanSkyRain) {
      this.velocity.x = _fwd.x * 3.0;
      this.velocity.z = _fwd.z * 3.0;
      this.velocity.y = 11.0;
    } else if (isLuffyGatlingEx || isGear3GatlingUlt) {
      this.velocity.x = _fwd.x * 3.0;
      this.velocity.z = _fwd.z * 3.0;
    } else {
      this.velocity.x = _fwd.x * 6.5;
      this.velocity.z = _fwd.z * 6.5;
    }

    this.state = isUlt ? 'ultimate' : 'skill';
    this.lastMoveLabel = skill.name;

    const isThumbBlowMove =
      motionStyle === 'thumb_blow_giant' ||
      motionStyle === 'thumb_blow_corkscrew' ||
      isGear3GatlingUlt ||
      (this.spec.id === 'luffy' &&
        this.formIndex === 2 &&
        (motionStyle === 'giant_leg_axe' || motionStyle === 'twin_bazooka'));

    // Note: On Ultimate, GameEngine slows simDt to 0.25x for 1.36 real seconds (= 0.34 sim sec),
    // so startupSec = 0.36 lands the 3D giant impact at the EXACT instant the Sakuga punch finishes!
    const startupSec = isUlt
      ? 0.36
      : isThumbBlowMove
        ? 0.34
        : motionStyle === 'sky_meteor_drop'
          ? 0.32
          : motionStyle === 'twin_bazooka' || motionStyle === 'rocket_slingshot'
            ? 0.24
            : motionStyle === 'roar_mouth_beam'
              ? 0.22
              : isLuffyGatlingEx
                ? 0.12
                : 0.14;
    const activeSec = isGear3GatlingUlt
      ? 1.85
      : isUlt
        ? isFlurry
          ? 0.92
          : 0.64
        : isLuffyGatlingEx
          ? 2.35
          : motionStyle === 'handstand_spin' || motionStyle === 'spin_tornado'
            ? 0.68
            : motionStyle === 'roar_mouth_beam'
              ? 0.56
              : isFlurry
                ? 0.58
                : 0.28;
    const recoverySec = isUlt ? 0.52 : isLuffyGatlingEx ? 0.34 : 0.3;

    if (isThumbBlowMove) {
      this.sound.playBoneBalloonInflate();
      this.squashX = 1.24;
      this.squashY = 1.12;
      if (!isUlt) {
        this.cb.onFloatingText(this.position, 'BONE BALLOON!', '#f3e8ff', 0.92);
      }
    }

    const skillPowerTier: 1 | 2 | 3 | 4 = isUlt
      ? 4
      : rageCost >= 200
        ? 3
        : rageCost >= 100
          ? 2
          : 1;
    this.vfx.spawnDeluxeSkillBurst(
      this.position,
      this.facingYaw,
      skillAccent,
      isUlt ? 0xfef08a : 0xffffff,
      skillPowerTier
    );

    if (isUlt) {
      this.invulnTimer = 2.25;
      this.sound.playUltimateCharge();
      this.cb.onTriggerUltimateCinematic?.(
        this.slot,
        skill.name.toUpperCase(),
        `${this.spec.name} · TUYỆT CHIÊU 3 NẤC NỘ`,
        accentHex
      );
      this.cb.onBanner(skill.name.toUpperCase(), `${this.spec.name} — ULTIMATE ART`, accentHex);
      this.vfx.spawnEnergyPillar(this.position, skillAccent, 3.4, 25, 0.95);
      this.vfx.spawnSonicCone(skillOrigin, this.facingYaw, skillAccent, 2.35, 23);
      this.vfx.spawnHakiLightningBurst(this.position, 14, skillAccent);

      if (
        this.spec.id === 'zoro' ||
        this.spec.id === 'shanks_crimson' ||
        this.spec.id === 'roger_king'
      ) {
        this.vfx.spawnHundredSlashFreeze(opponentPos, skillAccent);
      } else if (this.spec.id === 'law_surgeon') {
        this.vfx.spawnPlasmaDome(opponentPos, 0x38bdf8, 8.5, 1.4);
      } else if (this.spec.id === 'sanji' || this.spec.id === 'kizaru_light' || this.spec.id === 'doflamingo_string') {
        this.vfx.spawnLightningCage(opponentPos, skillAccent);
        if (this.spec.id === 'doflamingo_string') {
          this.vfx.spawnCrossSlashScar(opponentPos, this.facingYaw, 0xf472b6, 2.3);
        }
      } else if (this.spec.id === 'whitebeard_quake') {
        this.vfx.spawnPlasmaDome(opponentPos, 0xe2e8f0, 9.5, 1.35);
        this.cb.onGroundImpact?.(opponentPos, 7.5, 0x38bdf8);
        if (this.formIndex >= 1) {
          this.cb.onTriggerTsunami?.(3.0);
        }
      } else if (this.spec.id === 'marco_phoenix') {
        this.vfx.spawnFireExplosion(this.position, 0x22d3ee, 2.2);
        if (this.formIndex >= 2) {
          const heal = Math.round(this.maxHp * 0.08);
          this.hp = Math.min(this.maxHp, this.hp + heal);
          this.cb.onFloatingText(this.position, `TÁI SINH +${heal} HP`, '#22d3ee', 1.15);
        }
      } else if (this.spec.id === 'akainu_magma' || (this.spec.id === 'kaido' && this.formIndex === 3)) {
        this.vfx.spawnFireExplosion(opponentPos, 0xea580c, 2.6);
        this.vfx.spawnPlasmaDome(opponentPos, 0xdc2626, 8.0, 1.2);
      } else if (this.spec.id === 'kaido' || this.spec.id === 'jinbe_tide') {
        this.cb.onTriggerTsunami?.(2.8);
      } else if (this.spec.id === 'luffy' && this.formIndex === 2) {
        this.vfx.spawnShockwave(opponentPos, 0xef4444, 1.4, 9.5, 0.55);
      }
    } else {
      const tierBadge =
        rageCost >= 200 ? ' [SIÊU CHIÊU · 2 NỘ]' : rageCost >= 100 ? ' [EX · 1 NỘ]' : '';
      this.cb.onFloatingText(
        this.position,
        `${skill.name.toUpperCase()}${tierBadge}`,
        accentHex,
        rageCost >= 100 ? 1.18 : 1.04
      );
      if (
        (this.spec.id === 'luffy' && (skill.type.includes('red_hawk') || skill.burn)) ||
        this.spec.id === 'akainu_magma'
      ) {
        this.vfx.spawnSpiralFireTunnel(skillOrigin, this.facingYaw, 0xf97316, 9);
        this.sound.playFireWhoosh();
      } else if (
        this.spec.id === 'zoro' ||
        this.spec.id === 'shanks_crimson' ||
        this.spec.id === 'roger_king' ||
        this.spec.id === 'law_surgeon' ||
        this.spec.id === 'brook_soul'
      ) {
        this.sound.playSwordSlash();
        this.vfx.spawnCrossSlashScar(this.position, this.facingYaw, skillAccent, 1.95);
        if (rageCost >= 200) {
          this.vfx.spawnHundredSlashFreeze(opponentPos, skillAccent);
        }
      } else if (
        skill.burn ||
        skill.type.includes('fire') ||
        skill.type.includes('magma') ||
        this.spec.id === 'sanji'
      ) {
        this.sound.playFireWhoosh();
        this.vfx.spawnSpiralFireTunnel(skillOrigin, this.facingYaw, skillAccent, 7);
        if (this.spec.id === 'sanji' && rageCost >= 200) {
          this.vfx.spawnLightningCage(opponentPos, skillAccent);
        }
      } else {
        this.sound.playPunchHeavy();
      }
      if (skill.hakiLightning || this.formIndex >= 2 || rageCost >= 200) {
        this.vfx.spawnHakiLightningBurst(this.position, 6, skillAccent);
      }
    }

    // Trigger Luffy's Distinct Curved Elastic Limb Trajectories & Canonical Gear 3 Colossal Scale!
    if (this.elasticLimbs) {
      if (isGear3GatlingUlt) {
        this.elasticLimbs.gatlingPool.startStorm({
          durationSec: activeSec,
          reach: 14.0,
          formTier: 2,
          isAwakened: true,
          fistScaleMultiplier: 4.8,
        });
        this.sound.playRubberSnap();
      } else if (isSnakemanSkyRain) {
        const targetDist = THREE.MathUtils.clamp(
          this.position.distanceTo(opponentPos),
          3.0,
          12.0
        );
        this.elasticLimbs.gatlingPool.startStorm({
          durationSec: activeSec,
          reach: 14.0,
          formTier: this.formIndex,
          isAwakened: this.isAwakened,
          fistScaleMultiplier: 1.85,
          pattern: 'mamba_zigzag',
          targetDistance: targetDist,
        });
        this.sound.playRubberSnap();
      } else if (isLuffyGatlingEx) {
        this.elasticLimbs.gatlingPool.startStorm({
          durationSec: activeSec,
          reach: this.formIndex === 2 ? 9.6 : 8.6,
          formTier: this.formIndex,
          isAwakened: this.isAwakened,
        });
        this.sound.playRubberSnap();
      } else if (motionStyle === 'thumb_blow_giant' || motionStyle === 'thumb_blow_corkscrew') {
        const colossalScale = isUlt
          ? this.formIndex === 4
            ? 7.8
            : 7.2
          : this.formIndex === 2
            ? 5.9
            : 5.2;
        this.elasticLimbs.triggerStretch(
          {
            limb: 'rightArm',
            reach: isUlt ? 10.6 : 9.8,
            startupSec,
            activeSec,
            recoverySec,
            giantScale: colossalScale,
            hakiCoated: true,
            flaming: isUlt || Boolean(skill.burn) || this.isAwakened || this.formIndex === 4,
            flameHex: this.formIndex === 4 ? 0xfef08a : 0xf97316,
            overheadSlam: isUlt || slot === 'W_U',
            thumbBlowInflate: true,
            corkscrew: motionStyle === 'thumb_blow_corkscrew',
          },
          this.formIndex
        );
        this.sound.playRubberSnap();
      } else if (motionStyle === 'giant_leg_axe') {
        const axeScale =
          this.formIndex === 2 ? 6.4 : this.formIndex === 4 ? 6.6 : 2.35;
        this.elasticLimbs.triggerStretch(
          {
            limb: 'rightLeg',
            reach: 9.8,
            startupSec,
            activeSec,
            recoverySec,
            giantScale: axeScale,
            hakiCoated: this.formIndex === 2 || this.formIndex === 3,
            flaming: this.formIndex === 4 || this.isAwakened,
            flameHex: this.formIndex === 4 ? 0xfef08a : 0xf97316,
            verticalAxeSlam: true,
            thumbBlowInflate: this.formIndex === 2 || this.formIndex === 4,
          },
          this.formIndex
        );
        this.sound.playRubberSnap();
      } else if (motionStyle === 'twin_bazooka') {
        const twinScale =
          this.formIndex === 2 ? 5.4 : rageCost >= 200 ? 2.5 : 1.75;
        this.elasticLimbs.triggerStretch(
          {
            limb: 'bothArms',
            reach: 9.8,
            startupSec,
            activeSec,
            recoverySec,
            giantScale: twinScale,
            hakiCoated: this.formIndex >= 2 || rageCost >= 200,
            flaming: this.formIndex === 1 || this.formIndex === 4 || this.isAwakened,
            flameHex: this.formIndex === 4 ? 0xfef08a : 0xf97316,
            rearPullBazooka: true,
            thumbBlowInflate: this.formIndex === 2,
          },
          this.formIndex
        );
        this.sound.playRubberSnap();
      } else if (motionStyle === 'rocket_slingshot') {
        this.elasticLimbs.triggerStretch(
          {
            limb: 'bothArms',
            reach: 9.4,
            startupSec,
            activeSec,
            recoverySec,
            giantScale: this.formIndex === 4 ? 2.2 : 1.35,
            hakiCoated: this.formIndex === 3,
            flaming: this.formIndex === 4,
            flameHex: 0xfef08a,
            rocketSlingshot: true,
          },
          this.formIndex
        );
        this.sound.playRubberSnap();
      } else if (motionStyle === 'corkscrew_rifle') {
        const rifleScale = isUlt ? 5.6 : rageCost >= 200 ? 2.6 : 1.85;
        this.elasticLimbs.triggerStretch(
          {
            limb: 'rightArm',
            reach: 9.8,
            startupSec,
            activeSec,
            recoverySec,
            giantScale: rifleScale,
            hakiCoated: true,
            flaming: Boolean(skill.burn) || this.formIndex === 1 || isUlt,
            flameHex: 0xf97316,
            corkscrew: true,
          },
          this.formIndex
        );
        this.sound.playRubberSnap();
      } else if (motionStyle === 'spin_tornado') {
        this.elasticLimbs.triggerStretch(
          {
            limb: 'rightLeg',
            reach: 9.2,
            startupSec,
            activeSec,
            recoverySec,
            giantScale: this.formIndex === 4 ? 2.4 : 1.55,
            hakiCoated: this.formIndex >= 2,
            flaming: this.formIndex === 1 || this.formIndex === 4,
            flameHex: this.formIndex === 4 ? 0xfef08a : 0xf43f5e,
            spin360: true,
          },
          this.formIndex
        );
        this.sound.playRubberSnap();
      } else if (motionStyle === 'sky_meteor_drop' && this.formIndex === 2) {
        // Gear 3 Thor Elephant Gun: aerial leap + 6.2x lightning Haki Bone-Balloon slam!
        this.elasticLimbs.triggerStretch(
          {
            limb: 'rightArm',
            reach: 9.8,
            startupSec,
            activeSec,
            recoverySec,
            giantScale: 6.2,
            hakiCoated: true,
            flaming: true,
            flameHex: 0x38bdf8,
            overheadSlam: true,
            thumbBlowInflate: true,
          },
          this.formIndex
        );
        this.sound.playRubberSnap();
      } else if (isGear5BajrangUlt) {
        this.elasticLimbs.triggerStretch(
          {
            limb: 'rightArm',
            reach: 17.0,
            startupSec,
            activeSec,
            recoverySec,
            giantScale: 14.0,
            hakiCoated: true,
            flaming: true,
            flameHex: 0xfef08a,
            overheadSlam: true,
            thumbBlowInflate: true,
          },
          4
        );
        this.sound.playRubberSnap();
      } else if (motionStyle !== 'soru_blink' && motionStyle !== 'sky_meteor_drop') {
        this.comboStrikeParity = (this.comboStrikeParity + 1) % 2;
        const skillArm = this.comboStrikeParity === 1 ? 'leftArm' : 'rightArm';
        this.elasticLimbs.triggerStretch(
          {
            limb: skillArm,
            reach: skill.range ? Math.min(9.6, skill.range) : 8.8,
            startupSec,
            activeSec,
            recoverySec,
            giantScale: this.formIndex === 2 ? 5.2 : 1.35,
            hakiCoated: this.formIndex >= 2 || rageCost >= 200,
            flaming: Boolean(skill.burn) || this.formIndex === 1 || this.formIndex === 4,
            flameHex: this.formIndex === 4 ? 0xfef08a : 0xf97316,
          },
          this.formIndex
        );
        this.sound.playRubberSnap();
      }
    }

    const groundSlam =
      isUlt ||
      motionStyle === 'thumb_blow_giant' ||
      motionStyle === 'giant_leg_axe' ||
      motionStyle === 'sky_meteor_drop' ||
      motionStyle === 'overhead_cleave' ||
      skill.type.includes('slam') ||
      skill.type.includes('stomp') ||
      skill.type.includes('aoe') ||
      skill.type.includes('shockwave') ||
      skill.type.includes('tremor');

    const baseSkillRange = isGear3GatlingUlt
      ? 13.5
      : isSnakemanSkyRain
        ? 15
        : isGear5BajrangUlt
          ? 17.0
          : isLuffyGatlingEx
            ? this.formIndex === 2
              ? 9.8
              : 8.8
            : motionStyle === 'thumb_blow_giant' || motionStyle === 'giant_leg_axe'
              ? 10.2
              : skill.aoeRadius ?? (skill.range ? Math.min(skill.range, 10.2) : 7.0);
    const scaledSkillDmg = Math.round(skill.damage * variant.damageMult);
    const computedDamage = isFlurry
      ? Math.max(5, Math.round(scaledSkillDmg / hits))
      : scaledSkillDmg;

    this.activeAttack = {
      label: skill.name,
      isSkill: !isUlt,
      isUltimate: isUlt,
      skillSlot: slot,
      skillSpec: isSnakemanSkyRain
        ? { ...skill, aoeRadius: skill.aoeRadius ?? 4.8 }
        : skill,
      motionStyle,
      blinkExecuted: false,
      diveExecuted: false,
      damage: isGear5BajrangUlt ? Math.max(480, computedDamage) : computedDamage,
      range: Number((baseSkillRange * variant.rangeMult).toFixed(2)),
      knockback: isGear3GatlingUlt ? 1.4 : isLuffyGatlingEx ? 0.65 : skill.knockback ?? (isUlt ? 32 : 17),
      launchY: isGear3GatlingUlt
        ? 0.45
        : isLuffyGatlingEx
          ? 0.25
          : isUlt
            ? 12.5
            : motionStyle === 'vertical_split_kick' || motionStyle === 'spin_tornado'
              ? 12.5
              : 5.0,
      guardDamage: isUlt ? 100 : skill.guardBreak ? 100 : isLuffyGatlingEx ? 8 : 38,
      hakiGain: isUlt ? 0 : isLuffyGatlingEx ? 1 : 10,
      unblockable: isUlt || Boolean(skill.guardBreak),
      guardBreak: isUlt || Boolean(skill.guardBreak),
      superArmor: true,
      burn:
        Boolean(skill.burn) ||
        (this.spec.id === 'sanji' && this.formIndex >= 1) ||
        (this.spec.id === 'kaido' && this.formIndex === 3) ||
        (isLuffyGatlingEx && this.isAwakened),
      hakiLightning:
        isUlt ||
        Boolean(skill.hakiLightning) ||
        Boolean(skill.lightning) ||
        this.formIndex >= 2,
      groundSlam,
      groundSlamTriggered: false,
      hitstopKey: isUlt && !isGear3GatlingUlt ? 'ultimate' : isLuffyGatlingEx || isGear3GatlingUlt ? 'light' : 'skill',
      startupSec,
      activeSec,
      recoverySec,
      elapsed: 0,
      hitsRemaining: hits,
      hitInterval: isFlurry ? activeSec / hits : 0.18,
      nextHitTime: startupSec,
      didHitEnemy: false,
      projectileFired: false,
      reflectsProjectiles: Boolean(skill.reflectsProjectiles),
      limbStretch: 'none',
      isGatlingStorm: isLuffyGatlingEx || isGear3GatlingUlt,
      gatlingHitIndex: 0,
      gatlingTotalHits: hits,
      disableComboProration: isLuffyGatlingEx || isGear3GatlingUlt,
    };

    const keyTag =
      slot === 'U_neutral'
        ? 'U (EX)'
        : slot === 'W_U'
          ? 'W + U'
          : slot === 'S_U'
            ? 'S + U'
            : slot === 'I_neutral'
              ? 'I (SUPER)'
              : slot === 'W_I'
                ? 'W + I (SUPER)'
                : slot === 'S_I'
                  ? 'S + I'
                  : 'O (ULTIMATE)';
    this.cb.onLogInput?.(this.slot, keyTag, skill.name);
    return true;
  }

  /**
   * Executes Conditional Crisis / Mastery Arts:
   * - `Y_awakened`: Awakened Super (HP <= 35%, 100 Rage)
   * - `P_desperation`: Desperation Art ("ĐƯỜNG CÙNG", HP <= 15%, 0 Rage, 1x per match!)
   * - `F_finisher`: Combo Execution Finisher (Combo >= 20 Hits, 0 Rage)
   */
  public startConditionalSkill(
    id: ConditionalSkillId,
    opponentPos: THREE.Vector3,
    trainingInfiniteRage = false
  ): boolean {
    if (!this.canAct() && !this.canHitCancel()) return false;
    const condMap = this.currentForm.conditionalSkills;
    const skill = condMap?.[id];
    if (!skill) return false;

    const check = canUseConditionalSkill(id, {
      rage: this.rage,
      isAwakened: this.isAwakened,
      desperationReady: this.desperationReady,
      desperationUsed: this.desperationUsed,
      comboCount: this.comboHitCount,
      trainingInfiniteRage,
    });

    if (!check.allowed) {
      const msg =
        id === 'Y_awakened'
          ? check.reason === 'need_1_rage_bar'
            ? 'CẦN 1 NẤC NỘ (100)'
            : 'CẦN THỨC TỈNH (HP ≤ 35%)'
          : id === 'P_desperation'
            ? check.reason === 'already_used'
              ? 'ĐƯỜNG CÙNG ĐÃ DÙNG!'
              : 'CẦN ĐƯỜNG CÙNG (HP ≤ 15%)'
            : 'CẦN COMBO ≥ 20 ĐÒN!';
      this.cb.onFloatingText(this.position, msg, '#f87171', 0.96);
      return false;
    }

    if (!trainingInfiniteRage && check.rageCost > 0) {
      this.rage = Math.max(0, this.rage - check.rageCost);
    }
    if (id === 'P_desperation') {
      this.desperationUsed = true;
      this.desperationReady = false;
    }

    this.faceTarget(opponentPos);
    this.getForwardVector(_fwd);

    const motionStyle = classifySkillMotionStyle(
      this.spec.id,
      this.formIndex,
      this.subMode,
      undefined,
      id,
      skill
    );

    const isDesp = id === 'P_desperation';
    const isFinisher = id === 'F_finisher';
    const hits = skill.hits ?? (isDesp ? 14 : isFinisher ? 1 : 6);
    const startupSec = isDesp ? 0.36 : motionStyle === 'thumb_blow_giant' ? 0.3 : 0.16;
    const activeSec = isDesp ? 0.88 : hits > 1 ? 0.58 : 0.3;
    const recoverySec = isDesp ? 0.5 : 0.32;

    if (motionStyle === 'sky_meteor_drop') {
      this.velocity.x = _fwd.x * 12;
      this.velocity.z = _fwd.z * 12;
      this.velocity.y = 15.5;
      this.vfx.spawnSkyWalkRings(this.position, 0xfbbf24);
    } else if (motionStyle === 'thunder_bagua_blitz') {
      this.velocity.x = _fwd.x * 32;
      this.velocity.z = _fwd.z * 32;
    } else {
      this.velocity.x = _fwd.x * (isFinisher ? 20 : isDesp ? 12 : 16);
      this.velocity.z = _fwd.z * (isFinisher ? 20 : isDesp ? 12 : 16);
    }

    this.state = isDesp ? 'ultimate' : 'skill';
    this.invulnTimer = isDesp ? 2.2 : 0.68;
    this.lastMoveLabel = skill.name;

    const accent = isDesp ? 0xef4444 : isFinisher ? 0xfacc15 : 0xf97316;
    const accentHex = '#' + accent.toString(16).padStart(6, '0');

    this.vfx.spawnDeluxeSkillBurst(
      this.position,
      this.facingYaw,
      accent,
      0xfef08a,
      isDesp ? 4 : 3
    );

    if (isDesp) {
      this.sound.playUltimateCharge();
      this.cb.onTriggerUltimateCinematic?.(
        this.slot,
        skill.name.toUpperCase(),
        `${this.spec.name} · ĐƯỜNG CÙNG TUYỆT VỌNG (HP ≤ 15%)`,
        '#ef4444'
      );
      this.cb.onBanner(
        skill.name.toUpperCase(),
        `${this.spec.name} — ĐƯỜNG CÙNG (1X MATCH)`,
        '#ef4444'
      );
      this.vfx.spawnEnergyPillar(this.position, 0xef4444, 3.4, 24, 0.95);
      this.vfx.spawnHakiLightningBurst(this.position, 12, 0xef4444);
      if (this.spec.id === 'zoro') {
        this.vfx.spawnHundredSlashFreeze(opponentPos, 0xef4444);
      } else if (this.spec.id === 'sanji') {
        this.vfx.spawnLightningCage(opponentPos, 0x38bdf8);
      } else if (this.spec.id === 'kaido') {
        this.cb.onTriggerTsunami?.(3.0);
      }
    } else {
      this.sound.playFinisherBoom();
      this.vfx.spawnEnergyPillar(this.position, accent, 2.2, 17, 0.55);
      this.cb.onFloatingText(
        this.position,
        isFinisher
          ? `KẾT LIỄU COMBO · ${skill.name.toUpperCase()}!`
          : `SIÊU CHIÊU THỨC TỈNH · ${skill.name.toUpperCase()}!`,
        accentHex,
        1.25
      );
    }

    if (this.elasticLimbs) {
      if (motionStyle === 'thumb_blow_giant') {
        this.sound.playBoneBalloonInflate();
        this.elasticLimbs.triggerStretch(
          {
            limb: 'rightArm',
            reach: 10.2,
            startupSec,
            activeSec,
            recoverySec,
            giantScale: 6.2,
            hakiCoated: true,
            flaming: true,
            flameHex: 0xf97316,
            overheadSlam: true,
            thumbBlowInflate: true,
          },
          this.formIndex
        );
      } else {
        this.elasticLimbs.triggerStretch(
          {
            limb: 'bothArms',
            reach: 10.2,
            startupSec,
            activeSec,
            recoverySec,
            giantScale: isFinisher ? 5.2 : 2.8,
            hakiCoated: true,
            flaming: true,
            flameHex: isDesp ? 0xef4444 : 0xf97316,
            spin360: isDesp,
            rearPullBazooka: isFinisher,
          },
          this.formIndex
        );
      }
      this.sound.playRubberSnap();
    }

    this.activeAttack = {
      label: skill.name,
      isSkill: !isDesp,
      isUltimate: isDesp || isFinisher,
      skillSpec: skill,
      motionStyle,
      blinkExecuted: false,
      diveExecuted: false,
      damage: hits > 1 ? Math.max(8, Math.round(skill.damage / hits)) : skill.damage,
      range: skill.aoeRadius ?? skill.range ?? 9.8,
      knockback: skill.knockback ?? 28,
      launchY: isDesp ? 13.5 : 8.5,
      guardDamage: 100,
      hakiGain: 0,
      unblockable: true,
      guardBreak: true,
      superArmor: true,
      burn: true,
      hakiLightning: true,
      groundSlam: true,
      groundSlamTriggered: false,
      hitstopKey: isDesp || isFinisher ? 'ultimate' : 'skill',
      startupSec,
      activeSec,
      recoverySec,
      elapsed: 0,
      hitsRemaining: hits,
      hitInterval: hits > 1 ? activeSec / hits : 0.2,
      nextHitTime: startupSec,
      didHitEnemy: false,
      projectileFired: false,
      reflectsProjectiles: false,
      limbStretch: 'none',
      disableComboProration: true,
    };

    const keyLabel =
      id === 'Y_awakened'
        ? 'Y (AWAKEN)'
        : id === 'P_desperation'
          ? 'P (DESPERATION)'
          : 'F (FINISHER)';
    this.cb.onLogInput?.(this.slot, keyLabel, skill.name);
    return true;
  }

  public fireSkillProjectileIfNeeded(opponentPos: THREE.Vector3): void {
    const atk = this.activeAttack;
    if (!atk || atk.projectileFired || !atk.skillSpec) return;

    const type = atk.skillSpec.type;
    const isSnakemanPython =
      this.spec.id === 'luffy' &&
      this.formIndex === 3 &&
      this.subMode === 'snakeman' &&
      (atk.skillSlot === 'S_U' || atk.skillSlot === 'I_neutral' || atk.skillSlot === 'W_I');

    const isProjectileSkill =
      isSnakemanPython ||
      type.includes('wave') ||
      type.includes('beam') ||
      type.includes('cannon') ||
      type.includes('throw_lightning') ||
      type.includes('wind_blades') ||
      type.includes('tornado') ||
      type.includes('crescent') ||
      type.includes('green_arc') ||
      type.includes('dragon_slash') ||
      type.includes('grill_cross') ||
      type.includes('fire_kick_rain') ||
      type.includes('red_hawk') ||
      type.includes('compressed');

    if (!isProjectileSkill) return;

    atk.projectileFired = true;
    _tmpOrigin.copy(this.position).setY(this.position.y + 1.95);
    _tmpDir.copy(opponentPos).sub(this.position);
    _tmpDir.y = Math.max(-0.35, (opponentPos.y + 1.4 - _tmpOrigin.y) * 0.18);
    if (_tmpDir.lengthSq() < 0.01) this.getForwardVector(_tmpDir);
    _tmpDir.normalize();

    const accent = this.getFormAccentHex();
    const scaledDmg = Math.round(
      atk.skillSpec.damage * this.currentForm.multipliers.damage * 0.72
    );

    // 1. Snakeman Zig-Zag Python Homing Serpents
    if (isSnakemanPython || type.includes('compressed')) {
      const count = atk.skillSlot === 'I_neutral' ? 3 : atk.skillSlot === 'W_I' ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const angleOff = (i - (count - 1) / 2) * 0.34;
        _tmpShotDir.copy(_tmpDir).applyAxisAngle(_axisY, angleOff);
        this.projectiles.spawn({
          ownerSlot: this.slot,
          kind: 'python_homing',
          origin: _tmpOrigin,
          direction: _tmpShotDir,
          speed: 26,
          radius: 1.4,
          damage: Math.round(scaledDmg / count),
          knockback: 16,
          color: 0xe11d48,
          homingBends: 2,
          hakiLightning: true,
        });
      }
      return;
    }

    // 2. Gear 5 Kaminari Jagged 3D Thunder Spear hurled from the sky!
    if (type.includes('throw_lightning')) {
      const skyOrigin = _tmpOrigin.clone().setY(Math.max(this.position.y + 2.4, 5.2));
      const downDir = opponentPos.clone().add(new THREE.Vector3(0, 1.0, 0)).sub(skyOrigin).normalize();
      this.projectiles.spawn({
        ownerSlot: this.slot,
        kind: 'lightning_bolt',
        origin: skyOrigin,
        direction: downDir,
        speed: 34,
        radius: 2.1,
        damage: scaledDmg,
        knockback: 24,
        color: 0xfef08a,
        guardBreak: true,
        hakiLightning: true,
      });
      return;
    }

    // 3. Kaido Continuous 16m Bolo Breath / Magma Bolo Breath Dragon Laser!
    if (this.spec.id === 'kaido' && type.includes('beam')) {
      const jawOrigin = _tmpOrigin
        .clone()
        .addScaledVector(_tmpDir, 1.2)
        .setY(this.position.y + (this.formIndex >= 2 ? 3.15 : 2.45));
      this.sound.playFireWhoosh();
      this.projectiles.spawn({
        ownerSlot: this.slot,
        kind: 'mouth_beam',
        origin: jawOrigin,
        direction: _tmpDir,
        speed: 28,
        radius: this.formIndex === 3 ? 2.65 : this.formIndex === 2 ? 2.25 : 1.95,
        damage: scaledDmg,
        knockback: 24,
        color: this.formIndex === 3 ? 0xea580c : 0xf97316,
        burn: true,
        guardBreak: true,
        hakiLightning: this.formIndex >= 2,
      });
      return;
    }

    // 4. Kaido Demolition Gust (Kaifu) — Horizontal Fan of 4 Curved Wind Scythes!
    if (type.includes('wind_blades')) {
      for (let i = 0; i < 4; i++) {
        const spread = (i - 1.5) * 0.22;
        _tmpShotDir.copy(_tmpDir).applyAxisAngle(_axisY, spread);
        this.projectiles.spawn({
          ownerSlot: this.slot,
          kind: 'wind_scythe',
          origin: _tmpOrigin,
          direction: _tmpShotDir,
          speed: 27,
          radius: 1.75,
          damage: Math.round(scaledDmg * 0.42),
          knockback: 16,
          color: 0x38bdf8,
        });
      }
      return;
    }

    // 5. Zoro Coiled 3D Emerald/Crimson Dragon Slash (Dragon Damnation / 1080 King Phoenix)
    if (
      this.spec.id === 'zoro' &&
      (type.includes('dragon_slash') || (this.formIndex === 2 && type.includes('crescent')))
    ) {
      this.projectiles.spawn({
        ownerSlot: this.slot,
        kind: 'dragon_slash',
        origin: _tmpOrigin,
        direction: _tmpDir,
        speed: 27,
        radius: 2.25,
        damage: scaledDmg,
        knockback: 22,
        color: 0x22c55e,
        guardBreak: true,
        hakiLightning: true,
      });
      return;
    }

    // 6. Santoryu Rashomon / Sanji Bien Cuit: Grill Shot Cross-Slash Wave
    if (type.includes('double_crescent') || type.includes('grill_cross')) {
      this.projectiles.spawn({
        ownerSlot: this.slot,
        kind: 'cross_slash',
        origin: _tmpOrigin,
        direction: _tmpDir,
        speed: 26,
        radius: 1.9,
        damage: scaledDmg,
        knockback: 18,
        color: this.spec.id === 'sanji' ? 0xf97316 : accent,
        burn: this.spec.id === 'sanji',
        guardBreak: true,
      });
      return;
    }

    // 7. Sanji Poêle à Frire: Spectre (Aerial Volley of 4 Blazing Fireballs) or Luffy Red Hawk Fire Blast
    if (type.includes('fire_kick_rain') || type.includes('red_hawk') || type.includes('cannon')) {
      const volley = type.includes('fire_kick_rain') ? 4 : 1;
      for (let i = 0; i < volley; i++) {
        const spread = (i - (volley - 1) / 2) * 0.2;
        _tmpShotDir.copy(_tmpDir).applyAxisAngle(_axisY, spread);
        this.projectiles.spawn({
          ownerSlot: this.slot,
          kind: 'fire_beam',
          origin: _tmpOrigin,
          direction: _tmpShotDir,
          speed: 28,
          radius: 1.65,
          damage: Math.round(scaledDmg / (volley > 1 ? 2.1 : 1)),
          knockback: 18,
          color: this.spec.id === 'kaido' ? 0xdc2626 : 0xf97316,
          burn: !type.includes('cannon'),
          guardBreak: true,
        });
      }
      return;
    }

    // 8. Spinning 3D Cyclone Tornado (Zoro Tatsumaki / Kaido Dragon Twister)
    if (type.includes('tornado')) {
      this.projectiles.spawn({
        ownerSlot: this.slot,
        kind: 'tornado',
        origin: this.position,
        direction: _tmpDir,
        speed: 14.5,
        radius: 2.75,
        damage: scaledDmg,
        knockback: 19,
        color: accent,
        hakiLightning: this.formIndex >= 2,
      });
      return;
    }

    // 9. Multi-Arc Crescent Waves (360 Pound Phoenix, Asura Ichibugin, Bird Dance)
    const multi =
      type.includes('triple') || (this.spec.id === 'zoro' && this.formIndex === 1) ? 3 : 1;
    for (let i = 0; i < multi; i++) {
      const spread = (i - (multi - 1) / 2) * 0.26;
      _tmpShotDir.copy(_tmpDir).applyAxisAngle(_axisY, spread);
      this.projectiles.spawn({
        ownerSlot: this.slot,
        kind: 'crescent_slash',
        origin: _tmpOrigin,
        direction: _tmpShotDir,
        speed: 25,
        radius: this.formIndex >= 2 ? 2.1 : 1.55,
        damage: Math.round(scaledDmg / (multi > 1 ? 1.8 : 1)),
        knockback: 15,
        color: accent,
        hakiLightning: this.formIndex >= 2,
      });
    }
  }

  public triggerHitFlash(): void {
    this.hitFlashTimer = 0.05;
    this.rig.setHitFlash(true);
  }

  public update(
    dt: number,
    elapsed: number,
    moveInput: THREE.Vector3,
    opponent: Fighter,
    trainingMode: boolean,
    showcaseYaw?: number
  ): void {
    (Object.keys(this.cooldowns) as SkillSlot[]).forEach((k) => {
      if (this.cooldowns[k] > 0) {
        this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
      }
    });
    for (const sid of Object.keys(this.customSkillCooldowns)) {
      if (this.customSkillCooldowns[sid] > 0) {
        this.customSkillCooldowns[sid] = Math.max(0, this.customSkillCooldowns[sid] - dt);
      }
    }
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.wetTimer > 0) this.wetTimer = Math.max(0, this.wetTimer - dt);
    if (this.slowTimer > 0) this.slowTimer = Math.max(0, this.slowTimer - dt);
    if (this.armorShredTimer > 0) this.armorShredTimer = Math.max(0, this.armorShredTimer - dt);
    if (this.bleedTimer > 0 && this.state !== 'ko') {
      this.bleedTimer -= dt;
      this.bleedTickAcc += dt;
      if (this.bleedTickAcc >= 0.55) {
        this.bleedTickAcc = 0;
        this.hp = Math.max(1, this.hp - 12);
      }
    }
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.comboChain = [];
    }
    if (this.comboHitTimer > 0) {
      this.comboHitTimer -= dt;
      if (this.comboHitTimer <= 0) {
        this.comboHitCount = 0;
        this.comboDamage = 0;
      }
    }
    this.timeSinceDamaged += dt;

    this.trailHp = THREE.MathUtils.damp(this.trailHp, this.hp, 4.5, dt);
    this.checkAndTriggerHpThresholds();

    if (trainingMode) {
      this.haki = Math.min(this.maxHaki, this.haki + 45 * dt);
      if (this.timeSinceDamaged > 4.2 && this.hp < this.maxHp && !this.isAwakened) {
        this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.55 * dt);
      }
    }

    if (!this.isBlocking && this.state !== 'dash') {
      this.stamina = Math.min(this.maxStamina, this.stamina + 24 * dt);
    }
    this.skillEnergy = Math.min(
      this.maxSkillEnergy,
      this.skillEnergy + (trainingMode ? 80 : 24) * dt
    );

    if (this.formIndex > 0 && !trainingMode && this.state !== 'ko') {
      this.haki = Math.max(0, this.haki - this.currentForm.drainPerSec * dt);
      if (this.haki <= 0) {
        this.formIndex = 0;
        this.recomputeMaxHp(true);
        this.rig.applyFormVisual(0, this.subMode);
        if (this.equippedSkinId !== 'skin_default') {
          this.rig.applySkinOverride?.(this.equippedSkinId);
        }
        this.syncScale();
        this.sound.stopGear5Drums();
        this.cb.onFormChanged?.(this.slot);
        this.cb.onFloatingText(this.position, 'HAKI DEPLETED', '#cbd5e1', 0.95);
      }
    }

    if (this.burnTimer > 0 && this.state !== 'ko') {
      this.burnTimer -= dt;
      this.burnTickAcc += dt;
      if (this.burnTickAcc >= 0.45) {
        this.burnTickAcc = 0;
        this.hp = Math.max(1, this.hp - 14);
        this.vfx.spawnSprite(
          'fire',
          this.position.clone().add(new THREE.Vector3(0, 1.5, 0)),
          {
            color: 0xf97316,
            startScale: 1.0,
            endScale: 0.3,
            maxLife: 0.25,
          }
        );
      }
    }

    if (
      this.spec.id === 'kaido' &&
      this.formIndex === 3 &&
      this.state !== 'ko' &&
      opponent.state !== 'ko' &&
      this.position.distanceTo(opponent.position) < 5.6
    ) {
      opponent.burnTimer = Math.max(opponent.burnTimer, 1.5);
    }

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      if (this.hitFlashTimer <= 0) {
        this.rig.setHitFlash(false);
      }
    }

    if (this.stealthTimer > 0) {
      this.stealthTimer -= dt;
      if (this.stealthTimer <= 0) {
        this.rig.setStealthOpacity(1);
      }
    }

    const wetMult = this.wetTimer > 0 ? 0.58 : 1.0;
    const slowMult = this.slowTimer > 0 ? 0.72 : 1.0;
    const awakenSpd = this.isAwakened ? 1.12 : 1.0;
    const moveSpeed =
      this.spec.baseStats.speed *
      this.currentForm.multipliers.speed *
      this.effectiveCombatStats.moveSpeedMult *
      wetMult *
      slowMult *
      awakenSpd;

    if (this.state === 'dash') {
      this.dashTimer -= dt;
      const dashSpeed = moveSpeed * 2.5;
      this.velocity.x = this.dashDir.x * dashSpeed;
      this.velocity.z = this.dashDir.z * dashSpeed;
      if (this.dashTimer <= 0) {
        this.state = this.isGrounded ? 'idle' : 'jump';
      }
    } else if (
      this.state === 'attack' ||
      this.state === 'skill' ||
      this.state === 'ultimate'
    ) {
      const atk = this.activeAttack;
      if (atk) {
        atk.elapsed += dt;
        const total = atk.startupSec + atk.activeSec + atk.recoverySec;

        // Distinct Per-Skill Dynamic Trajectories (Soru Vanish, Rocket Slingshot, Sky-Walk Meteor Dive, Oni Giri Cross Scar)!
        if (atk.elapsed >= atk.startupSec && !atk.blinkExecuted) {
          atk.blinkExecuted = true;
          const accent = this.getFormAccentHex();

          if (atk.motionStyle === 'soru_blink') {
            this.vfx.spawnSoruVanishBurst(this.position, accent);
            this.sound.playTeleportBlink();
            if (this.spec.id === 'sanji') {
              this.stealthTimer = 0.28;
              this.rig.setStealthOpacity(0.16);
            }
            // Teleport cleanly in front of / flanking opponent within arena bounds!
            _tmpDir.copy(opponent.position).sub(this.position).setY(0);
            if (_tmpDir.lengthSq() < 0.01) this.getForwardVector(_tmpDir);
            else _tmpDir.normalize();
            const activeR = getActiveArenaRadius();
            const blinkX = THREE.MathUtils.clamp(
              opponent.position.x - _tmpDir.x * 2.1,
              -(activeR - 2),
              activeR - 2
            );
            const blinkZ = THREE.MathUtils.clamp(
              opponent.position.z - _tmpDir.z * 2.1,
              -(activeR - 2),
              activeR - 2
            );
            this.position.set(blinkX, opponent.position.y, blinkZ);
            this.faceTarget(opponent.position);
            this.vfx.spawnSoruVanishBurst(this.position, accent);
            if (this.spec.id === 'zoro') {
              this.vfx.spawnCrossSlashScar(opponent.position, this.facingYaw, accent, 1.55);
              this.sound.playSwordSlash();
            }
          } else if (atk.motionStyle === 'rocket_slingshot') {
            // Slingshot body forward after rubber hands anchor ahead!
            this.faceTarget(opponent.position);
            this.getForwardVector(_fwd);
            this.velocity.x = _fwd.x * 32;
            this.velocity.z = _fwd.z * 32;
            this.velocity.y = 4.2;
            this.vfx.spawnSonicCone(
              _tmpOrigin.copy(this.position).setY(this.position.y + 1.4),
              this.facingYaw,
              accent,
              1.65,
              21
            );
          } else if (atk.motionStyle === 'thunder_bagua_blitz') {
            this.getForwardVector(_fwd);
            this.velocity.x = _fwd.x * 35;
            this.velocity.z = _fwd.z * 35;
            if (this.spec.id === 'zoro') {
              this.vfx.spawnCrossSlashScar(opponent.position, this.facingYaw, accent, 1.7);
            } else {
              this.vfx.spawnHakiLightningBurst(this.position, 8, accent);
            }
          } else if (
            atk.motionStyle === 'vertical_split_kick' &&
            atk.skillSpec?.type.includes('grill_cross')
          ) {
            this.vfx.spawnCrossSlashScar(opponent.position, this.facingYaw, 0xf97316, 1.5);
          }
        }

        // Sky-Walk / Ragnaraku / Thor Elephant Gun diagonal meteor dive from apex!
        if (
          atk.motionStyle === 'sky_meteor_drop' &&
          !atk.diveExecuted &&
          atk.elapsed >= atk.startupSec
        ) {
          atk.diveExecuted = true;
          const isKaminariThrow = Boolean(atk.skillSpec?.type.includes('throw_lightning'));
          if (!isKaminariThrow) {
            _tmpDir.copy(opponent.position).sub(this.position);
            const horizDist = Math.hypot(_tmpDir.x, _tmpDir.z);
            if (horizDist > 0.2) {
              this.velocity.x = (_tmpDir.x / horizDist) * Math.min(28, horizDist * 3.8);
              this.velocity.z = (_tmpDir.z / horizDist) * Math.min(28, horizDist * 3.8);
            }
            this.velocity.y = -30;
            this.vfx.spawnSonicCone(
              _tmpOrigin.copy(this.position).setY(this.position.y + 1.2),
              this.facingYaw,
              this.getFormAccentHex(),
              1.8,
              22
            );
          }
        }

        if (
          atk.reflectsProjectiles &&
          atk.elapsed >= atk.startupSec &&
          atk.elapsed <= atk.startupSec + atk.activeSec
        ) {
          const reflected = this.projectiles.reflectNearby(this.slot, this.position, 6.4);
          if (reflected > 0) {
            this.sound.playPerfectParry();
            this.cb.onFloatingText(this.position, 'BOUNCE REFLECT!', '#ffffff', 1.25);
          }
        }

        if (atk.elapsed >= atk.startupSec && !atk.projectileFired) {
          this.fireSkillProjectileIfNeeded(opponent.position);
          this.getForwardVector(_fwd);
          _tmpImpact.copy(this.position).addScaledVector(_fwd, atk.range * 0.65);
          this.cb.onPropImpact(_tmpImpact, atk.range * 0.55, atk.damage);
        }

        // Gear 3 Elephant Roc Gatling storm trauma & colossal finisher slam at end of activeSec
        const isGear3StormUlt =
          atk.isUltimate &&
          atk.isGatlingStorm &&
          this.spec.id === 'luffy' &&
          this.formIndex === 2;
        if (isGear3StormUlt) {
          if (
            atk.elapsed >= atk.startupSec &&
            atk.elapsed < atk.startupSec + atk.activeSec &&
            atk.elapsed - (atk.lastStormTraumaTime ?? atk.startupSec - 0.18) >= 0.18
          ) {
            atk.lastStormTraumaTime = atk.elapsed;
            this.cb.onCameraTrauma(0.28);
          }
          if (atk.elapsed >= atk.startupSec + atk.activeSec && !atk.gatlingFinisherTriggered) {
            atk.gatlingFinisherTriggered = true;
            this.elasticLimbs?.gatlingPool.triggerFinisherPunch(14.0, 9.0);
            this.getForwardVector(_fwd);
            _tmpCrack.copy(this.position).addScaledVector(_fwd, 6.0);
            _tmpCrack.y = 0;
            if (Math.hypot(_tmpCrack.x, _tmpCrack.z) <= getActiveArenaRadius() - 1.2) {
              this.cb.onGroundImpact?.(_tmpCrack, 9.0, 0x9333ea);
              this.vfx.spawnShockwave(_tmpCrack, 0x9333ea, 1.4, 13.5, 0.52);
            }
            this.cb.onCameraTrauma(0.65);
            this.sound.playFinisherBoom();
          }
        }

        // Ground impact crack decal on heavy slams / Ultimates / Meteor Dives!
        const slamReady =
          atk.motionStyle === 'sky_meteor_drop'
            ? atk.diveExecuted && this.position.y <= 1.2
            : atk.elapsed >= atk.startupSec;
        if (atk.groundSlam && !atk.groundSlamTriggered && slamReady) {
          atk.groundSlamTriggered = true;
          const isG5BajrangUlt =
            atk.isUltimate && this.spec.id === 'luffy' && this.formIndex === 4;
          this.getForwardVector(_fwd);
          _tmpCrack
            .copy(this.position)
            .addScaledVector(
              _fwd,
              isG5BajrangUlt
                ? 4.5
                : atk.motionStyle === 'sky_meteor_drop'
                  ? 1.1
                  : atk.isUltimate
                    ? 3.0
                    : 2.3
            );
          _tmpCrack.y = 0;
          if (Math.hypot(_tmpCrack.x, _tmpCrack.z) <= getActiveArenaRadius() - 1.2) {
            const isGiantMove =
              atk.isUltimate ||
              atk.motionStyle === 'thumb_blow_giant' ||
              atk.motionStyle === 'giant_leg_axe';
            const crackScale = isG5BajrangUlt
              ? 14.0
              : atk.isUltimate
                ? 8.2
                : isGiantMove
                  ? 6.4
                  : 4.6;
            const shockwaveRadius = isG5BajrangUlt ? 18.0 : crackScale * 1.45;
            const slamHex = isG5BajrangUlt ? 0xfef08a : this.getFormAccentHex();
            this.cb.onGroundImpact?.(_tmpCrack, crackScale, slamHex);
            this.vfx.spawnShockwave(
              _tmpCrack,
              slamHex,
              isG5BajrangUlt ? 1.8 : 1.15,
              shockwaveRadius,
              isG5BajrangUlt ? 0.62 : 0.42
            );
            this.vfx.spawnPlasmaDome(
              _tmpCrack,
              slamHex,
              0xffffff,
              0.9,
              isG5BajrangUlt ? 12.5 : atk.isUltimate ? 7.8 : isGiantMove ? 5.8 : 4.4,
              isG5BajrangUlt ? 0.65 : atk.isUltimate ? 0.48 : 0.34
            );
            this.vfx.spawnRockDebris(
              _tmpCrack,
              isG5BajrangUlt ? 22 : atk.isUltimate ? 14 : isGiantMove ? 10 : 7,
              slamHex,
              isG5BajrangUlt ? 1.8 : atk.isUltimate ? 1.35 : 1.05
            );
            if (atk.isUltimate) {
              this.vfx.spawnEnergyPillar(
                _tmpCrack,
                slamHex,
                isG5BajrangUlt ? 5.2 : 2.8,
                isG5BajrangUlt ? 38 : 22,
                isG5BajrangUlt ? 1.05 : 0.65
              );
            }
            if (isG5BajrangUlt) {
              this.cb.onCameraTrauma(0.95);
              this.cb.onImpactFrame('bw', 110);
            }
          }
        }

        if (atk.limbStretch !== 'none' && !this.elasticLimbs) {
          if (
            atk.elapsed >= atk.startupSec &&
            atk.elapsed <= atk.startupSec + atk.activeSec
          ) {
            const p = (atk.elapsed - atk.startupSec) / atk.activeSec;
            const ext =
              1 + Math.sin(p * Math.PI) * (this.formIndex >= 2 ? 3.8 : 4.4);
            this.rig.setLimbStretch(atk.limbStretch, ext);
          } else {
            this.rig.setLimbStretch('none', 1);
          }
        }

        const drag =
          atk.motionStyle === 'thunder_bagua_blitz' || atk.motionStyle === 'rocket_slingshot'
            ? 4.2
            : 8.0;
        this.velocity.x *= Math.exp(-drag * dt);
        this.velocity.z *= Math.exp(-drag * dt);

        if (atk.elapsed >= total) {
          this.rig.setLimbStretch('none', 1);
          this.activeAttack = null;
          this.state = this.isGrounded ? 'idle' : 'jump';
        }
      } else {
        this.state = 'idle';
      }
    } else if (
      this.state === 'transform' ||
      this.state === 'hitstun' ||
      this.state === 'launched' ||
      this.state === 'knockdown' ||
      this.state === 'ringout'
    ) {
      this.stateTimer -= dt;
      this.velocity.x *= Math.exp(-4.5 * dt);
      this.velocity.z *= Math.exp(-4.5 * dt);
      if (this.stateTimer <= 0) {
        this.state = this.isGrounded ? 'idle' : 'jump';
      }
    } else if (this.state === 'guard' || this.state === 'perfect_guard') {
      this.faceTarget(opponent.position);
      this.velocity.x *= Math.exp(-12 * dt);
      this.velocity.z *= Math.exp(-12 * dt);
      this.stamina = Math.max(0, this.stamina - 4 * dt);
      if (this.stamina <= 0) {
        this.state = 'idle';
      }
    } else if (this.state === 'ko') {
      this.velocity.x *= Math.exp(-4 * dt);
      this.velocity.z *= Math.exp(-4 * dt);
    } else {
      if (moveInput.lengthSq() > 0.01) {
        const dir = moveInput.clone().normalize();
        const accel = this.isGrounded ? 18 : 9;
        this.velocity.x = THREE.MathUtils.damp(
          this.velocity.x,
          dir.x * moveSpeed,
          accel,
          dt
        );
        this.velocity.z = THREE.MathUtils.damp(
          this.velocity.z,
          dir.z * moveSpeed,
          accel,
          dt
        );
        const targetYaw = Math.atan2(dir.x, dir.z);
        let diff = targetYaw - this.facingYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.facingYaw += diff * (1 - Math.exp(-14 * dt));
        if (this.isGrounded) this.state = 'move';
        this.walkCycle += Math.hypot(this.velocity.x, this.velocity.z) * dt * 0.9;
      } else {
        this.velocity.x *= Math.exp(-12 * dt);
        this.velocity.z *= Math.exp(-12 * dt);
        if (this.isGrounded) {
          this.state = 'idle';
          if (showcaseYaw !== undefined) {
            this.facingYaw = showcaseYaw;
          } else {
            this.faceTarget(opponent.position);
          }
        }
      }
    }

    const distFromCenter = Math.hypot(this.position.x, this.position.z);
    const overIsland = distFromCenter <= getActiveArenaRadius() + 0.35;

    this.velocity.y -= 34 * dt;
    this.position.addScaledVector(this.velocity, dt);

    const isBoundman =
      this.spec.id === 'luffy' &&
      this.formIndex === 3 &&
      this.subMode === 'boundman';

    if (overIsland && this.position.y <= 0) {
      this.position.y = 0;
      if (!this.wasGrounded && this.velocity.y < -6) {
        this.squashX = 1.2;
        this.squashY = 0.8;
        this.vfx.spawnShockwave(this.position, 0xd6d3d1, 0.4, 2.5, 0.22);
        if (this.velocity.y < -15) {
          this.cb.onGroundImpact?.(this.position, 3.8, this.getFormAccentHex());
        }
      }
      this.velocity.y = isBoundman && this.state !== 'ko' ? 5.2 : 0;
      this.airJumpsLeft = this.spec.id === 'sanji' ? 4 : 1;
      if (this.state === 'jump') this.state = 'idle';
    }
    this.wasGrounded = this.isGrounded;

    const isGear5 = this.spec.id === 'luffy' && this.formIndex === 4;
    const g5Elastic = isGear5 ? Math.sin(elapsed * 9) * 0.05 : 0;
    this.squashX = THREE.MathUtils.damp(this.squashX, 1 + g5Elastic, 12, dt);
    this.squashY = THREE.MathUtils.damp(this.squashY, 1 - g5Elastic, 12, dt);
    this.syncScale();

    // Ambient Form OR Crisis Awakening ("THỨC TỈNH") Battle Aura (zero-GC scratch vectors)!
    if ((this.formIndex > 0 || this.isAwakened) && this.state !== 'ko') {
      this.auraTick += dt;
      if (this.auraTick >= 0.14) {
        this.auraTick = 0;
        _tmpAuraPos.set(
          this.position.x + (Math.random() - 0.5) * 1.5,
          this.position.y + 0.5 + Math.random() * 1.9,
          this.position.z + (Math.random() - 0.5) * 1.5
        );
        if (this.isAwakened && this.formIndex === 0) {
          this.vfx.spawnSprite('fire', _tmpAuraPos, {
            color: this.desperationReady ? 0xef4444 : 0xfbbf24,
            startScale: 0.78,
            endScale: 0.22,
            maxLife: 0.32,
            vel: _tmpAuraVel.set(0, 3.2, 0),
            opacity: 0.85,
          });
        } else if (this.spec.id === 'luffy' && this.formIndex === 1) {
          this.vfx.spawnSprite('cloud', _tmpAuraPos, {
            color: 0xffd1dc,
            startScale: 0.55,
            endScale: 1.5,
            maxLife: 0.42,
            vel: _tmpAuraVel.set(0, 2.5, 0),
            opacity: 0.72,
          });
        } else if (this.spec.id === 'luffy' && this.formIndex === 4) {
          this.vfx.spawnSprite('cloud', _tmpAuraPos, {
            color: 0xffffff,
            startScale: 0.75,
            endScale: 1.9,
            maxLife: 0.48,
            vel: _tmpAuraVel.set(0, 2.2, 0),
          });
        } else if (
          (this.spec.id === 'zoro' && this.formIndex >= 1) ||
          (this.spec.id === 'kaido' && this.formIndex >= 1) ||
          (this.spec.id === 'luffy' && this.formIndex >= 2)
        ) {
          this.vfx.spawn3DLightningArcs(
            this.position,
            1,
            this.getFormAccentHex(),
            0.68
          );
        } else if (this.spec.id === 'sanji' && this.formIndex >= 1) {
          this.vfx.spawnSprite('fire', _tmpAuraPos, {
            color: this.formIndex === 2 ? 0x38bdf8 : 0xf97316,
            startScale: 0.85,
            endScale: 0.25,
            maxLife: 0.28,
            vel: _tmpAuraVel.set(0, 3.0, 0),
          });
        } else if (this.formIndex >= 1) {
          this.vfx.spawn3DLightningArcs(
            this.position,
            1,
            this.getFormAccentHex(),
            0.68
          );
        }
      }
    }

    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.facingYaw;
    this.rig.contactShadow.position.y = overIsland ? -this.position.y + 0.025 : -99;
    const shadowScale = THREE.MathUtils.clamp(1 - this.position.y * 0.06, 0.35, 1.15);
    this.rig.contactShadow.scale.setScalar(
      shadowScale * this.currentForm.multipliers.scale
    );

    if (this.customUniversal) {
      const atk = this.activeAttack;
      const atkProgress = atk
        ? Math.min(1, atk.elapsed / Math.max(0.05, atk.startupSec + atk.activeSec))
        : 0;
      this.customUniversal.update(
        dt,
        elapsed,
        this.state,
        this.walkCycle,
        atkProgress,
        isGear5,
        atk?.strikeSide ?? 1
      );
      this.updateVrmFormAura(elapsed);
    } else if (this.customVrm) {
      const atk = this.activeAttack;
      const atkProgress = atk
        ? Math.min(1, atk.elapsed / Math.max(0.05, atk.startupSec + atk.activeSec))
        : 0;
      this.customVrm.update(
        dt,
        elapsed,
        this.state,
        this.walkCycle,
        atkProgress,
        atk?.strikeSide ?? 1
      );
      this.updateVrmFormAura(elapsed);
    } else {
      this.animatePose(dt, elapsed);
      this.rig.updateAccessories(dt, elapsed, this.formIndex, this.subMode);
    }
    this.elasticLimbs?.update(dt, elapsed);
  }

  private animatePose(dt: number, elapsed: number): void {
    const r = this.rig;
    const k = 1 - Math.exp(-16 * dt);
    const camTurn = Math.sin(this.facingYaw) >= 0 ? -1 : 1;
    const isShowcase = Math.abs(Math.cos(this.facingYaw)) > 0.65;

    let torsoRotX = 0;
    let torsoRotY = 0;
    let bodyRotX = 0;
    let bodyRotY = 0;
    let bodyRotZ = 0;
    let bodyPosY = 0;
    let headRotX = 0;
    let headRotY = 0;
    let lShX = 0;
    let rShX = 0;
    let lShZ = -0.22;
    let rShZ = 0.22;
    let lElbX = -0.35;
    let rElbX = -0.35;
    let lElbZ = 0;
    let rElbZ = 0;
    let lHipX = 0;
    let rHipX = 0;
    let lShinX = 0;
    let rShinX = 0;

    if (this.state === 'ko') {
      bodyRotX = -Math.PI * 0.48;
      lShZ = -1.1;
      rShZ = 1.1;
      lElbX = -0.2;
      rElbX = -0.2;
    } else if (this.state === 'hitstun' || this.state === 'launched') {
      torsoRotX = -0.45;
      headRotX = -0.25;
      lShX = -0.8;
      rShX = -0.8;
      lShZ = -0.7;
      rShZ = 0.7;
      lElbX = -0.65;
      rElbX = -0.65;
    } else if (this.state === 'guard' || this.state === 'perfect_guard') {
      torsoRotX = 0.22;
      lShX = -1.15;
      rShX = -1.15;
      lShZ = 0.42;
      rShZ = -0.42;
      lElbX = -1.35;
      rElbX = -1.35;
    } else if (this.state === 'transform') {
      torsoRotX = -0.24;
      headRotX = -0.22;
      lShX = -0.45;
      rShX = -0.45;
      lShZ = -1.25;
      rShZ = 1.25;
      lElbX = -0.85;
      rElbX = -0.85;
    } else if (this.state === 'dash') {
      torsoRotX = 0.56;
      headRotX = -0.32;
      lShX = 0.85;
      rShX = 0.85;
      lElbX = -0.55;
      rElbX = -0.55;
      lHipX = -0.42;
      rHipX = 0.45;
    } else if (
      this.state === 'attack' ||
      this.state === 'skill' ||
      this.state === 'ultimate'
    ) {
      const atk = this.activeAttack;
      const dur = Math.max(0.05, (atk?.startupSec ?? 0.15) + (atk?.activeSec ?? 0.25));
      const p = atk ? Math.min(1, atk.elapsed / dur) : 0.5;
      const inStartup = Boolean(atk && atk.elapsed < atk.startupSec);
      const swing = Math.sin(p * Math.PI);
      const style = atk?.motionStyle ?? 'standard';

      if (style === 'gatling_storm') {
        // Wide rooted horse-stance while firing rapid alternating Left/Right 40-Hit Gatling Storm!
        const pump = Math.sin(elapsed * 54);
        torsoRotX = 0.32;
        torsoRotY = pump * 0.34;
        lHipX = -0.38;
        rHipX = 0.38;
        lShinX = 0.44;
        rShinX = 0.44;
        lShX = -1.32 + pump * 0.78;
        rShX = -1.32 - pump * 0.78;
        lElbX = -0.22 - Math.max(0, pump) * 0.35;
        rElbX = -0.22 - Math.max(0, -pump) * 0.35;
      } else if (style === 'thumb_blow_giant' || style === 'thumb_blow_corkscrew') {
        if (inStartup) {
          // Canonical Hone Fusen: Luffy bites his right thumb & puffs chest up with pressurized air!
          torsoRotX = -0.26;
          headRotX = 0.14;
          rShX = -1.68;
          rShZ = -0.48;
          rElbX = -2.12;
          lShX = -0.35;
          lShZ = -0.75;
          lElbX = -0.9;
          lHipX = -0.25;
          rHipX = 0.25;
        } else {
          // Massive forward body-throw driving the 5.9x–7.8x Colossal Haki Fist!
          torsoRotX = 0.52 * swing;
          torsoRotY = style === 'thumb_blow_corkscrew' ? p * Math.PI * 2 : 0.68 * swing;
          rShX = -1.72;
          rElbX = -0.08;
          lShX = 0.75;
          lElbX = -0.95;
          lHipX = -0.55;
          rHipX = 0.45;
        }
      } else if (style === 'giant_leg_axe') {
        if (inStartup && this.spec.id === 'luffy' && this.formIndex === 2) {
          // Thumb-blow into leg before kicking 9.8m sky-high!
          torsoRotX = -0.32;
          rShX = -1.62;
          rShZ = -0.45;
          rElbX = -2.05;
          rHipX = -2.35;
        } else {
          const slamT = atk
            ? THREE.MathUtils.clamp((atk.elapsed - atk.startupSec) / Math.max(0.08, atk.activeSec), 0, 1)
            : 0.5;
          // Kick straight up (-2.75 rad) then cleave vertically down (+0.25 rad)!
          rHipX = slamT < 0.35 ? -2.75 : THREE.MathUtils.lerp(-2.75, 0.2, (slamT - 0.35) / 0.65);
          torsoRotX = slamT < 0.35 ? -0.42 : 0.48;
          lShZ = -0.85;
          rShZ = 0.85;
        }
      } else if (style === 'twin_bazooka') {
        if (inStartup) {
          // Stretch both arms far behind back!
          torsoRotX = 0.38;
          lShX = 1.25;
          rShX = 1.25;
          lElbX = -0.2;
          rElbX = -0.2;
        } else {
          // Snap both palms forward simultaneously!
          torsoRotX = 0.48;
          lShX = -1.58;
          rShX = -1.58;
          lShZ = 0.16;
          rShZ = -0.16;
          lElbX = -0.06;
          rElbX = -0.06;
        }
      } else if (style === 'rocket_slingshot') {
        // Horizontal flying torpedo / Rhino Schneider twin-foot dropkick!
        const isDropkick = Boolean(atk?.skillSpec?.type.includes('dropkick'));
        bodyRotX = isDropkick ? -0.85 : 0.92;
        lShX = isDropkick ? 0.6 : -1.55;
        rShX = isDropkick ? 0.6 : -1.55;
        lHipX = isDropkick ? -1.45 : 0.35;
        rHipX = isDropkick ? -1.45 : 0.35;
      } else if (style === 'corkscrew_rifle') {
        // Full 360° coiled torso twist + piercing Haki punch!
        bodyRotY = p * Math.PI * 2;
        torsoRotX = 0.36;
        rShX = -1.65;
        rElbX = -0.08;
        lShX = 0.72;
      } else if (style === 'handstand_spin') {
        // Sanji Party Table Kick Course: upside-down handstand on floor + 720° split-leg wheel!
        bodyRotZ = Math.PI;
        bodyPosY = 2.42;
        bodyRotY = p * Math.PI * 4;
        lShX = -3.05;
        rShX = -3.05;
        lElbX = -0.05;
        rElbX = -0.05;
        lHipX = -1.42;
        rHipX = 1.42;
      } else if (style === 'vertical_split_kick') {
        // Sanji Anti-Manner / Grill Shot: 180° vertical overhead blazing leg split!
        torsoRotX = -0.38 * swing;
        torsoRotY = 0.45 * swing;
        rHipX = -2.82 * swing;
        rShinX = 0.06;
        lHipX = 0.22;
        lShZ = -0.55;
        rShZ = 0.55;
      } else if (style === 'spin_tornado') {
        // 1080° Tatsumaki / Whip / Dragon Twister whirlwind!
        bodyRotY = p * Math.PI * 6;
        torsoRotX = 0.18;
        lShZ = -1.45;
        rShZ = 1.45;
        lElbX = -0.18;
        rElbX = -0.18;
        if (this.spec.id === 'luffy') {
          rHipX = -1.48;
        }
      } else if (style === 'sky_meteor_drop') {
        // High-altitude leap -> meteor crash pose!
        const diving = Boolean(atk?.diveExecuted);
        if (this.spec.id === 'sanji') {
          bodyRotX = diving ? 0.55 : -0.35;
          rHipX = diving ? -1.95 : -0.9;
          lHipX = 0.45;
        } else if (this.spec.id === 'kaido') {
          torsoRotX = diving ? 0.62 : -0.48;
          rShX = diving ? -0.45 : -2.75;
          lShX = diving ? -0.45 : -2.45;
        } else {
          torsoRotX = diving ? 0.48 : -0.3;
          rShX = diving ? -1.55 : -2.65;
          lShZ = -0.8;
        }
      } else if (style === 'thunder_bagua_blitz' || style === 'soru_blink') {
        if (inStartup) {
          // Low coiled Iaijutsu / Thunder Bagua crouch!
          torsoRotX = 0.55;
          torsoRotY = -0.95;
          lHipX = -0.65;
          rHipX = 0.55;
          lShinX = 0.75;
          rShinX = 0.65;
          rShX = 0.65;
          lShX = -0.85;
        } else {
          // Explosive follow-through slash / blitz!
          torsoRotX = 0.42;
          torsoRotY = 1.15;
          rShX = -1.45;
          rShZ = -0.85;
          lShX = -1.25;
          lShZ = 0.85;
          lHipX = -0.48;
          rHipX = 0.52;
        }
      } else if (style === 'roar_mouth_beam') {
        if (this.spec.id === 'kaido') {
          // Kaido Bolo Breath: chest & head rear back, then snap forward roaring laser!
          torsoRotX = inStartup ? -0.42 : 0.36;
          headRotX = inStartup ? -0.45 : 0.18;
          lShZ = -1.05;
          rShZ = 1.05;
        } else {
          // Zoro Phoenix / Snakeman Python wave launch!
          torsoRotY = -0.85 + swing * 2.15;
          torsoRotX = 0.28;
          rShX = -1.55 * swing;
          lShX = -1.35 * swing;
        }
      } else if (style === 'overhead_cleave') {
        torsoRotX = -0.48 + swing * 1.18;
        rShX = -2.65 + swing * 2.35;
        lShX = -2.35 + swing * 2.1;
        rElbX = -0.35;
        lElbX = -0.35;
      } else if (style === 'flurry_kick') {
        const kickWave = Math.sin(elapsed * 46);
        torsoRotX = -0.28;
        torsoRotY = kickWave * 0.85;
        rHipX = kickWave > 0 ? -1.95 * kickWave : 0.2;
        lHipX = kickWave < 0 ? 1.95 * kickWave : 0.2;
        lShZ = -0.55;
        rShZ = 0.55;
      } else if (this.spec.id === 'sanji' || this.spec.id === 'boa_empress') {
        const side = atk?.strikeSide ?? 1;
        torsoRotX = -0.38 * swing;
        if (side < 0) {
          torsoRotY = -swing * 1.45;
          lHipX = -1.92 * swing;
          lShinX = 0.22;
          rHipX = 0.24 * swing;
        } else {
          torsoRotY = swing * 1.45;
          rHipX = -1.92 * swing;
          rShinX = 0.22;
          lHipX = 0.24 * swing;
        }
        lShZ = -0.65;
        rShZ = 0.65;
        lElbX = -0.8;
        rElbX = -0.8;
      } else if (
        this.spec.id === 'zoro' ||
        this.spec.id === 'shanks_crimson' ||
        this.spec.id === 'roger_king' ||
        this.spec.id === 'law_surgeon' ||
        this.spec.id === 'brook_soul'
      ) {
        const side = atk?.strikeSide ?? 1;
        const dir = side < 0 ? -1 : 1;
        torsoRotY = (-0.82 + swing * 2.15) * dir;
        torsoRotX = 0.28;
        rShX = -1.58 * swing;
        lShX = -1.38 * swing;
        rShZ = (0.68 - swing * 1.35) * dir;
        lShZ = (-0.68 + swing * 1.35) * dir;
        lElbX = -0.42;
        rElbX = -0.42;
      } else if (
        this.spec.id === 'kaido' ||
        this.spec.id === 'bigmom_soul' ||
        this.spec.id === 'loki_elbaf'
      ) {
        const side = atk?.strikeSide ?? 1;
        torsoRotX = -0.45 + swing * 1.1;
        if (side < 0) {
          torsoRotY = 0.65 - swing * 1.45;
          lShX = -2.35 + swing * 2.2;
          lElbX = -0.55 + swing * 0.35;
          rShX = -0.75;
          rElbX = -0.7;
        } else {
          torsoRotY = -0.65 + swing * 1.45;
          rShX = -2.35 + swing * 2.2;
          rElbX = -0.55 + swing * 0.35;
          lShX = -0.75;
          lElbX = -0.7;
        }
      } else {
        // Brawlers & Luffy: Crisp alternating Left Punch <-> Right Punch <-> Twin-Arm Finisher!
        const side = atk?.strikeSide ?? 1;
        if (side === 0 || atk?.limbStretch === 'bothArms') {
          torsoRotX = 0.42 * swing;
          torsoRotY = 0;
          lShX = -1.64 * swing;
          rShX = -1.64 * swing;
          lShZ = 0.16;
          rShZ = -0.16;
          lElbX = -0.1 * (1 - swing);
          rElbX = -0.1 * (1 - swing);
          lHipX = -0.35 * swing;
          rHipX = 0.35 * swing;
        } else if (side < 0 || atk?.limbStretch === 'leftArm') {
          // Left Hook / Left Gomu Gomu Pistol!
          torsoRotY = 0.58 - swing * 1.32;
          torsoRotX = 0.26 * swing;
          lShX = -1.68 * swing;
          lElbX = -0.12 * (1 - swing);
          rShX = 0.58 * swing;
          rElbX = -0.95;
          lHipX = 0.32 * swing;
          rHipX = -0.28 * swing;
        } else {
          // Right Straight / Right Gomu Gomu Pistol!
          torsoRotY = -0.58 + swing * 1.32;
          torsoRotX = 0.26 * swing;
          rShX = -1.68 * swing;
          rElbX = -0.12 * (1 - swing);
          lShX = 0.58 * swing;
          lElbX = -0.95;
          lHipX = -0.32 * swing;
          rHipX = 0.28 * swing;
        }

        if (atk?.limbStretch === 'rightLeg') {
          rHipX = -1.68 * swing;
          torsoRotX = -0.28;
        } else if (atk?.limbStretch === 'leftLeg') {
          lHipX = -1.68 * swing;
          torsoRotX = -0.28;
        }
      }
    } else if (this.state === 'move') {
      const s = Math.sin(this.walkCycle);
      torsoRotX = 0.3;
      headRotX = -0.22;
      torsoRotY = s * 0.16;
      lHipX = s * 0.85;
      rHipX = -s * 0.85;
      lShinX = Math.max(0, -s * 0.78);
      rShinX = Math.max(0, s * 0.78);
      lShX = -s * 0.72 + 0.22;
      rShX = s * 0.72 + 0.22;
      lElbX = -0.85;
      rElbX = -0.85;
    } else if (this.state === 'jump') {
      torsoRotX = 0.16;
      lHipX = -0.55;
      rHipX = -0.25;
      lShinX = 0.85;
      rShinX = 0.45;
      lShZ = -0.65;
      rShZ = 0.65;
      lElbX = -0.75;
      rElbX = -0.75;
    } else {
      const breath = Math.sin(elapsed * 3.1 + this.slot * 1.3);
      const turnAmt = isShowcase ? 0.08 : 0.42;

      if (this.spec.id === 'luffy') {
        const g5Bounce = this.formIndex === 4 ? Math.sin(elapsed * 6.4) * 0.08 : 0;
        torsoRotX = 0.04 + breath * 0.025 + g5Bounce;
        torsoRotY = camTurn * turnAmt;
        headRotY = camTurn * (isShowcase ? -0.1 : 0.18);
        headRotX = -0.03 + breath * 0.02;
        lShX = 0.14 - breath * 0.04;
        rShX = -0.26 + breath * 0.04;
        lShZ = -0.22;
        rShZ = 0.24;
        lElbX = -0.95;
        rElbX = -1.12;
        lElbZ = 0.24;
        rElbZ = -0.24;
        lHipX = -0.14;
        rHipX = 0.14;
        lShinX = 0.2;
        rShinX = 0.16;
      } else if (this.spec.id === 'zoro') {
        torsoRotX = 0.08 + breath * 0.02;
        torsoRotY = camTurn * (turnAmt + 0.06);
        headRotY = camTurn * (isShowcase ? -0.08 : 0.22);
        headRotX = 0.03;
        lShX = -0.4 - breath * 0.03;
        rShX = -0.5 + breath * 0.03;
        lShZ = -0.28;
        rShZ = 0.3;
        lElbX = -0.72;
        rElbX = -0.78;
        lHipX = -0.22;
        rHipX = 0.2;
        lShinX = 0.28;
        rShinX = 0.22;
      } else if (this.spec.id === 'sanji') {
        torsoRotX = -0.03 + breath * 0.02;
        torsoRotY = camTurn * turnAmt;
        headRotY = camTurn * (isShowcase ? -0.08 : 0.18);
        headRotX = 0.02;
        lShX = 0.14;
        rShX = 0.12;
        lShZ = -0.14;
        rShZ = 0.14;
        lElbX = -0.55;
        rElbX = -0.52;
        lElbZ = 0.22;
        rElbZ = -0.22;
        lHipX = -0.1;
        rHipX = 0.14;
        lShinX = 0.14;
        rShinX = 0.16;
      } else {
        torsoRotX = 0.05 + breath * 0.03;
        torsoRotY = camTurn * (turnAmt * 0.85);
        headRotY = camTurn * (isShowcase ? -0.08 : 0.16);
        headRotX = 0.04;
        lShX = -0.18 - breath * 0.04;
        lShZ = -0.26;
        lElbX = -0.78;
        rShX = -0.48 + breath * 0.04;
        rShZ = 0.32;
        rElbX = -0.85;
        lHipX = -0.14;
        rHipX = 0.14;
        lShinX = 0.18;
        rShinX = 0.16;
      }
    }

    const isSpinningBody = bodyRotY !== 0 || bodyRotZ !== 0;
    r.bodyPivot.rotation.x = THREE.MathUtils.lerp(r.bodyPivot.rotation.x, bodyRotX, k);
    r.bodyPivot.rotation.y = isSpinningBody
      ? bodyRotY
      : THREE.MathUtils.lerp(r.bodyPivot.rotation.y, 0, k);
    r.bodyPivot.rotation.z = isSpinningBody
      ? bodyRotZ
      : THREE.MathUtils.lerp(r.bodyPivot.rotation.z, 0, k);
    r.bodyPivot.position.y = THREE.MathUtils.lerp(r.bodyPivot.position.y, bodyPosY, k);
    // Expressive Anime Head/Face Micro-Motion (eliminates stiff "plastic doll" stare!)
    const expressiveRoll =
      this.state === 'hitstun' || this.state === 'launched'
        ? Math.sin(elapsed * 26) * 0.12
        : this.state === 'attack' || this.state === 'skill' || this.state === 'ultimate'
          ? -torsoRotY * 0.22
          : Math.sin(elapsed * 2.1 + this.slot) * 0.032;
    const expressivePitchBoost =
      this.isAwakened && this.state === 'idle' ? -0.05 + Math.sin(elapsed * 4.2) * 0.025 : 0;

    r.torso.rotation.x = THREE.MathUtils.lerp(r.torso.rotation.x, torsoRotX, k);
    r.torso.rotation.y = THREE.MathUtils.lerp(r.torso.rotation.y, torsoRotY, k);
    r.head.rotation.x = THREE.MathUtils.lerp(
      r.head.rotation.x,
      headRotX + expressivePitchBoost,
      k
    );
    r.head.rotation.y = THREE.MathUtils.lerp(r.head.rotation.y, headRotY, k);
    r.head.rotation.z = THREE.MathUtils.lerp(r.head.rotation.z, expressiveRoll, k);
    r.leftShoulder.rotation.x = THREE.MathUtils.lerp(r.leftShoulder.rotation.x, lShX, k);
    r.rightShoulder.rotation.x = THREE.MathUtils.lerp(r.rightShoulder.rotation.x, rShX, k);
    r.leftShoulder.rotation.z = THREE.MathUtils.lerp(r.leftShoulder.rotation.z, lShZ, k);
    r.rightShoulder.rotation.z = THREE.MathUtils.lerp(r.rightShoulder.rotation.z, rShZ, k);
    r.leftForearm.rotation.x = THREE.MathUtils.lerp(r.leftForearm.rotation.x, lElbX, k);
    r.rightForearm.rotation.x = THREE.MathUtils.lerp(r.rightForearm.rotation.x, rElbX, k);
    r.leftForearm.rotation.z = THREE.MathUtils.lerp(r.leftForearm.rotation.z, lElbZ, k);
    r.rightForearm.rotation.z = THREE.MathUtils.lerp(r.rightForearm.rotation.z, rElbZ, k);
    r.leftHip.rotation.x = THREE.MathUtils.lerp(r.leftHip.rotation.x, lHipX, k);
    r.rightHip.rotation.x = THREE.MathUtils.lerp(r.rightHip.rotation.x, rHipX, k);
    r.leftShin.rotation.x = THREE.MathUtils.lerp(r.leftShin.rotation.x, lShinX, k);
    r.rightShin.rotation.x = THREE.MathUtils.lerp(r.rightShin.rotation.x, rShinX, k);
  }

  public toHudState(): FighterHudState {
    const form = this.currentForm;
    const skills = this.activeSkills;
    const maxCooldowns: Record<SkillSlot, number> = {
      U_neutral: skills.U_neutral.cd ?? 3,
      W_U: skills.W_U.cd ?? 4,
      S_U: skills.S_U.cd ?? 4,
      I_neutral: skills.I_neutral.cd ?? 5.5,
      W_I: skills.W_I.cd ?? 6.5,
      S_I: skills.S_I.cd ?? 6.0,
      O_ult: 4,
    };

    let formName = form.name;
    if (this.spec.id === 'luffy' && this.formIndex === 3) {
      formName =
        this.subMode === 'boundman' ? 'Gear 4: Boundman' : 'Gear 4: Snakeman';
    }

    return {
      slot: this.slot,
      characterId: this.spec.id,
      name: this.customUniversal
        ? `${this.spec.name} (3D)`
        : this.customVrm
          ? `${this.spec.name} (.VRM)`
          : this.spec.name,
      title: this.spec.title,
      bounty: this.spec.bounty,
      hp: Math.max(0, Math.round(this.hp)),
      trailHp: Math.max(0, Math.round(this.trailHp)),
      maxHp: this.maxHp,
      formHpBonusPct: getFormHpBonusPct(this.formIndex),
      stamina: Math.round(this.stamina),
      maxStamina: this.maxStamina,
      haki: Math.round(this.haki),
      maxHaki: this.maxHaki,
      rage: Math.round(this.rage),
      maxRage: this.maxRage,
      rageBars: getFilledRageBars(this.rage),
      isAwakened: this.isAwakened,
      desperationReady: this.desperationReady,
      desperationUsed: this.desperationUsed,
      comboFinisherReady: this.comboFinisherReady,
      formIndex: this.formIndex,
      formName,
      formId: form.id,
      subMode: this.subMode,
      state: this.state,
      comboCount: this.comboHitCount,
      comboDamage: Math.round(this.comboDamage),
      lastMoveLabel: this.lastMoveLabel,
      roundsWon: this.roundsWon,
      cooldowns: { ...this.cooldowns },
      maxCooldowns,
      isBlocking: this.isBlocking,
      isBurning: this.burnTimer > 0,
      isWet: this.wetTimer > 0,
      peakFormName: this.spec.forms[this.peakFormIndex]?.name ?? form.name,
      totalDamageDealt: Math.round(this.totalDamageDealt),
      maxCombo: this.maxCombo,
      skillEnergy: Math.round(this.skillEnergy),
      maxSkillEnergy: this.maxSkillEnergy,
      equippedSkinId: this.equippedSkinId,
      critRatePct: this.effectiveCombatStats.critRatePct,
      critPassiveName: this.effectiveCombatStats.critPassive.name,
      equippedRuneCount: this.equippedRuneIds.filter(Boolean).length,
      customSkills: this.equippedCustomSkills
        .map((binding) => {
          const sk = getCustomSkillById(binding.skillId);
          if (!sk) return null;
          return {
            skillId: sk.id,
            keyCode: binding.keyCode,
            name: sk.name,
            cooldown: Number((this.customSkillCooldowns[sk.id] ?? 0).toFixed(1)),
            maxCooldown: sk.cd,
            rageCost: sk.rageCost,
            accentHex: sk.accentHex,
            rarity: sk.rarity,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
      equippedComboTechs: [...this.equippedComboTechs],
    };
  }

  /**
   * Executes ANY unlimited custom-key skill bought & equipped on this fighter,
   * triggering its unique anime 3D VFX archetype, combat hitbox, cooldown & rage cost!
   */
  public startCustomSkill(
    skillId: string,
    opponentPos: THREE.Vector3,
    trainingInfiniteCooldowns: boolean,
    trainingInfiniteRage = false
  ): boolean {
    const canCancelBasic =
      this.state === 'attack' &&
      this.activeAttack &&
      !this.activeAttack.isSkill &&
      !this.activeAttack.isUltimate;
    if (!this.canAct() && !canCancelBasic) return false;

    const binding = this.equippedCustomSkills.find((b) => b.skillId === skillId);
    const skill: CustomSkillSpec | undefined = getCustomSkillById(skillId);
    if (!binding || !skill) return false;

    const cdLeft = this.customSkillCooldowns[skill.id] ?? 0;
    if (!trainingInfiniteCooldowns && cdLeft > 0.05) {
      this.cb.onFloatingText(this.position, `HỒI CHIÊU ${cdLeft.toFixed(1)}s`, '#94a3b8', 0.82);
      return false;
    }

    if (!trainingInfiniteRage && skill.rageCost > 0 && this.rage < skill.rageCost) {
      this.cb.onFloatingText(this.position, `CẦN ${skill.rageCost} NỘ!`, '#f59e0b', 0.9);
      return false;
    }

    const energyCost = skill.rageCost === 0 ? 18 : 0;
    if (!trainingInfiniteCooldowns && energyCost > 0 && this.skillEnergy < energyCost) {
      this.cb.onFloatingText(this.position, 'ĐANG HỒI NĂNG LƯỢNG KỸ NĂNG!', '#38bdf8', 0.85);
      return false;
    }

    if (!trainingInfiniteRage && skill.rageCost > 0) {
      this.rage = Math.max(0, this.rage - skill.rageCost);
    }
    if (!trainingInfiniteCooldowns && energyCost > 0) {
      this.skillEnergy = Math.max(0, this.skillEnergy - energyCost);
    }

    this.faceTarget(opponentPos);
    const effStats = this.effectiveCombatStats;
    const hasteMult = Math.max(0.55, 1 - effStats.cooldownHastePct / 100);
    this.customSkillCooldowns[skill.id] = trainingInfiniteCooldowns
      ? 0.25
      : Number((skill.cd * hasteMult).toFixed(2));

    const accentNum = parseInt(skill.accentHex.replace('#', ''), 16) || 0xf43f5e;
    const secNum = parseInt(skill.secondaryHex.replace('#', ''), 16) || 0xfef08a;
    this.getForwardVector(_fwd);
    const origin = _tmpOrigin.copy(this.position).setY(this.position.y + 1.85);

    this.state = 'skill';
    this.lastMoveLabel = skill.name;
    this.comboChain = [];
    this.velocity.x = _fwd.x * 10.5;
    this.velocity.z = _fwd.z * 10.5;

    // Trigger bespoke spectacular 3D Anime VFX per archetype!
    switch (skill.vfxArchetype) {
      case 'black_mamba_triangle':
      case 'king_cobra_coil':
        this.vfx.spawnBlackMambaTriangleBarrage(this.position, opponentPos, accentNum, secNum);
        this.sound.playHakiClash();
        this.cb.onCameraTrauma(0.62);
        break;
      case 'meteor_volcano':
        this.vfx.spawnMeteorVolcanoRain(opponentPos, accentNum, secNum);
        this.sound.playTransformBurst(2);
        this.cb.onGroundImpact?.(opponentPos, 5.2, accentNum);
        this.cb.onCameraTrauma(0.65);
        break;
      case 'glacial_ice_age':
        this.vfx.spawnGlacialIceSpikes(opponentPos, accentNum);
        this.sound.playWaterSplash();
        this.cb.onCameraTrauma(0.52);
        break;
      case 'kizaru_laser_rain':
        this.vfx.spawnPhotonLaserRain(opponentPos, accentNum);
        this.sound.playHakiClash();
        this.cb.onCameraTrauma(0.56);
        break;
      case 'dragon_slash_vortex':
      case 'rankyaku_tempest':
        this.vfx.spawnDragonSlashVortex(this.position, this.facingYaw, accentNum, secNum);
        this.sound.playSwordSlash();
        this.cb.onCameraTrauma(0.5);
        break;
      case 'haoshoku_sky_split':
        this.vfx.spawnConquerorSkySplit(this.position, opponentPos, accentNum);
        this.sound.playTransformBurst(3);
        this.cb.onCameraTrauma(0.72);
        this.cb.onImpactFrame('bw', 55);
        break;
      case 'galaxy_impact_dome':
      case 'quake_sea_shatter':
        this.vfx.spawnGalaxyImpactDome(opponentPos, accentNum, secNum);
        this.sound.playTransformBurst(3);
        this.cb.onGroundImpact?.(opponentPos, 6.2, accentNum);
        this.cb.onCameraTrauma(0.78);
        this.cb.onImpactFrame('bw', 65);
        break;
      case 'ope_gamma_room':
        this.vfx.spawnPlasmaDome(opponentPos, accentNum, secNum, 1.4, 9.5, 0.72);
        this.vfx.spawnCrossSlashScar(opponentPos, this.facingYaw, secNum, 2.2);
        this.sound.playSwordSlash();
        this.cb.onCameraTrauma(0.54);
        break;
      case 'gear5_dawn_star':
        this.vfx.spawnDizzyStarsBurst(opponentPos);
        this.vfx.spawnGalaxyImpactDome(opponentPos, accentNum, secNum);
        this.vfx.spawnSteamOrNikaClouds(this.position, 10, 0xffffff, 4.5);
        this.sound.playRubberSnap();
        this.cb.onCameraTrauma(0.7);
        this.cb.onImpactFrame('invert', 60);
        break;
      case 'ragnir_thunder_fall':
        this.vfx.spawnConquerorSkySplit(opponentPos, opponentPos, accentNum);
        this.vfx.spawnLightningCage(opponentPos, secNum);
        this.sound.playTransformBurst(3);
        this.cb.onGroundImpact?.(opponentPos, 5.5, accentNum);
        this.cb.onCameraTrauma(0.7);
        break;
      case 'birdcage_thread_storm':
        this.vfx.spawnHundredSlashFreeze(opponentPos, accentNum);
        this.vfx.spawnCrossSlashScar(opponentPos, this.facingYaw, secNum, 2.4);
        this.sound.playSwordSlash();
        this.cb.onCameraTrauma(0.55);
        break;
      case 'ifrit_hell_spiral':
      case 'phoenix_blue_nova':
        this.vfx.spawnFireExplosion(opponentPos, accentNum, 1.45);
        this.vfx.spawnEnergyPillar(this.position, accentNum, 2.4, 16, 0.54);
        this.vfx.spawnShockwave(this.position, secNum, 1.0, 8.8, 0.45);
        this.sound.playFireWhoosh();
        this.cb.onCameraTrauma(0.55);
        break;
      case 'red_hawk_meteor':
      case 'rokushiki_shigan_blitz':
      default:
        this.vfx.spawnSonicCone(origin, this.facingYaw, accentNum, 2.1, 20);
        this.vfx.spawnFireExplosion(opponentPos, accentNum, 1.35);
        this.vfx.spawnHakiLightningBurst(opponentPos, 10, secNum);
        this.sound.playPunchHeavy();
        this.cb.onCameraTrauma(0.54);
        break;
    }

    this.vfx.spawnDeluxeSkillBurst(
      this.position,
      this.facingYaw,
      accentNum,
      secNum,
      skill.rageCost >= 100 ? 3 : 2
    );
    this.cb.onFloatingText(this.position, skill.name.toUpperCase(), skill.accentHex, 1.1);
    this.cb.onLogInput?.(this.slot, binding.keyCode.replace(/^Key|^Digit/, ''), skill.name);

    const hits = Math.max(1, Math.min(10, skill.hits));
    this.activeAttack = {
      label: skill.name,
      isSkill: true,
      isUltimate: false,
      motionStyle: 'standard',
      damage: skill.damage / hits,
      range: Math.max(skill.range, skill.aoeRadius),
      knockback: skill.knockback,
      launchY: skill.vfxArchetype === 'galaxy_impact_dome' ? 9.5 : 5.5,
      guardDamage: skill.guardBreak ? 95 : 42,
      hakiGain: skill.rageCost === 0 ? 12 : 4,
      unblockable: Boolean(skill.unblockable),
      guardBreak: Boolean(skill.guardBreak),
      superArmor: true,
      burn: Boolean(skill.burn),
      hakiLightning: Boolean(skill.hakiLightning),
      groundSlam:
        skill.vfxArchetype === 'meteor_volcano' ||
        skill.vfxArchetype === 'galaxy_impact_dome' ||
        skill.vfxArchetype === 'quake_sea_shatter',
      groundSlamTriggered: false,
      hitstopKey: skill.rageCost >= 100 ? 'skill' : 'heavy',
      startupSec: 0.12,
      activeSec: hits > 1 ? 0.42 : 0.24,
      recoverySec: 0.26,
      elapsed: 0,
      hitsRemaining: hits,
      hitInterval: hits > 1 ? Math.max(0.04, 0.36 / hits) : 0.12,
      nextHitTime: 0,
      didHitEnemy: false,
      projectileFired: false,
      reflectsProjectiles: false,
      limbStretch: 'none',
      strikeSide: 0,
    };

    return true;
  }
}
