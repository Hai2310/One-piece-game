import * as THREE from 'three';
import gsap from 'gsap';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BloomEffect,
  ChromaticAberrationEffect,
  EffectComposer,
  EffectPass,
  RenderPass,
  SMAAEffect,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import { AssetManager } from './AssetManager';
import {
  Arena,
  ARENA_RADIUS,
  computeArenaScaleForMode,
  getActiveArenaRadius,
} from './Arena';
import { VFXManager } from './VFXManager';
import { SoundManager } from './SoundManager';
import { ProjectileManager } from './ProjectileManager';
import { CameraRig } from './CameraRig';
import { Fighter } from './Fighter';
import { YukaFighterAI } from './YukaFighterAI';
import { RapierDestructionWorld } from './PhysicsAndBVH';
import { LocalLoopbackNetworkAdapter, NET_ACTION_BITS } from './NetworkAdapter';
import { loadVrmAvatar, type LoadedVrmAvatar } from './VRMCharacterLoader';
import {
  loadModelManifest,
  loadUniversalAnimeAvatar,
  resolveCanonicalFormKey,
  tryLoadFormModelOverride,
  type LoadedUniversalAvatar,
  type ModelManifestFile,
} from './UniversalAnimeModelLoader';
import { LUFFY_BASE_FBX_MODEL_PATH } from './LuffyFbxBaseLoader';
import { getCharacterSpec, getCombosData, preloadRuntimeSpecs } from './specsLoader';
import {
  getSettings,
  isKeyCaptureActive,
  KeyRemapper,
  subscribeSettings,
  updateSettings,
  type GameSettings,
} from './GameSettings';
import { FIGHTER_CATALOG, type ScrollSlot } from '../../shared/economyCatalog';
import type { CustomSkillBinding } from '../../shared/customSkillsCatalog';
import type {
  BossRaidNetState,
  OnlineQueueMode,
  ServerWsPacket,
  TreasureRushNetState,
} from '../../shared/protocol';
import {
  AREA_CHANGE_COOLDOWN_SEC,
  AREA_CHANGE_CRASH_DAMAGE,
  InputBufferQueue,
  MAX_RAGE,
  PARTNER_ASSIST_COOLDOWN_SEC,
  STAGE_LABELS,
  TAG_SWITCH_COOLDOWN_SEC,
  assignSquadSlot,
  buildDefaultSquad,
  calculateHitOutcome,
  calculateRingOutPenalty,
  computeSharedHpTransfer,
  evaluateHakiClashWinner,
  getAwakenReadyState,
  getNextStageForAreaChange,
  getWeatherForRound,
  resolveAwakenButtonTier,
  resolveComboCancelSkill,
  resolveDirectionalSkillSlot,
  resolveNextComboMove,
  shouldTriggerAreaChange,
} from './combatRules';
import type {
  AIDifficulty,
  BenchMemberHudState,
  CharacterId,
  CinematicCutInState,
  ConditionalSkillId,
  FighterHudState,
  FloatingTextEvent,
  GameMode,
  GamePhase,
  GraphicsQuality,
  HakiClashState,
  HudSnapshot,
  InputHistoryEntry,
  MatchBanner,
  ObservationQteHud,
  RadialImpactBurst,
  SkillSlot,
  StageId,
  TeamFormat,
  TrainingDummyMode,
  WeatherId,
} from './types';

const _moveP1 = new THREE.Vector3();
const _moveP2 = new THREE.Vector3();
const _zeroMove = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _fwdVec = new THREE.Vector3();

type FighterLoadoutTarget = Fighter & {
  setEquippedRunes: (
    runeIds?: readonly (string | null)[] | null,
    runeLevels?: Record<string, number>,
    unlockedRings?: number
  ) => void;
  setEquippedScrolls?: (map: Partial<Record<ScrollSlot, string>>) => void;
  setEquippedCustomSkills?: (bindings?: readonly CustomSkillBinding[] | null) => void;
  setEquippedComboTechs?: (techIds?: readonly string[] | null) => void;
};

interface ObservationQteInternal extends ObservationQteHud {
  casterSlot: 1 | 2;
  holdingDragKey: boolean;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomEffect: BloomEffect | null = null;
  private chromaticEffect: ChromaticAberrationEffect | null = null;
  private chromaticPass: EffectPass | null = null;
  private chromaticState = { amount: 0 };
  private chromaTween: gsap.core.Tween | null = null;
  private scene!: THREE.Scene;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private cameraRig!: CameraRig;
  private assetManager = new AssetManager();
  private sound = new SoundManager();
  private arena!: Arena;
  private rapierWorld = new RapierDestructionWorld(ARENA_RADIUS);
  private vfx!: VFXManager;
  private projectiles!: ProjectileManager;
  private ai = new YukaFighterAI();
  public readonly network = new LocalLoopbackNetworkAdapter();

  private p1!: Fighter;
  private p2!: Fighter;
  private p1CharId: CharacterId = 'luffy';
  private p2CharId: CharacterId = 'kaido';
  private p1SquadIds: [CharacterId, CharacterId, CharacterId] = buildDefaultSquad('luffy', 1);
  private p2SquadIds: [CharacterId, CharacterId, CharacterId] = buildDefaultSquad('kaido', 2);
  private p1Squad: Fighter[] = [];
  private p2Squad: Fighter[] = [];
  private p1ActiveIdx = 0;
  private p2ActiveIdx = 0;
  private p1SwitchCd = 0;
  private p2SwitchCd = 0;
  private p1AssistCd = 0;
  private p2AssistCd = 0;
  private p1Assist: { fighter: Fighter; timer: number } | null = null;
  private p2Assist: { fighter: Fighter; timer: number } | null = null;
  private customP1Vrm: LoadedVrmAvatar | null = null;
  private customP1UniversalAvatar: LoadedUniversalAvatar | null = null;
  private customP1UniversalOwner: Fighter | null = null;
  private customP1UniversalCharId: CharacterId | null = null;
  private customP1ManualUpload = false;
  private customP2UniversalAvatar: LoadedUniversalAvatar | null = null;
  private customP2UniversalOwner: Fighter | null = null;
  private customP2UniversalCharId: CharacterId | null = null;
  private p1ModelReqVersion = 0;
  private p2ModelReqVersion = 0;
  private p1LoadoutMap = new Map<
    CharacterId,
    {
      skinId: string;
      maxUnlockedFormTier: number;
      skill1VariantId: string;
      skill2VariantId: string;
      equippedRuneIds?: (string | null)[];
      runeLevels?: Record<string, number>;
      unlockedRuneRings?: number;
      equippedScrollIds?: Partial<Record<ScrollSlot, string>>;
      equippedCustomSkills?: CustomSkillBinding[];
      equippedComboTechs?: string[];
    }
  >();

  private onlineMode: OnlineQueueMode | null = null;
  private bossRaidHud: BossRaidNetState | null = null;
  private treasureRushHud: TreasureRushNetState | null = null;
  private matchStartedAtMs = 0;
  private matchSettledEmitted = false;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private isRecordingVideo = false;
  public onMatchCompleted?: (summary: {
    winnerSlot: 1 | 2;
    p1Damage: number;
    p1MaxCombo: number;
    durationSec: number;
    onlineMode: OnlineQueueMode | null;
  }) => void;
  public onLocalCombatSync?: (payload: {
    x: number;
    y: number;
    z: number;
    facingYaw: number;
    state: string;
    formIndex: number;
    skillEnergy: number;
    rage: number;
    attackEvent?: {
      damage: number;
      comboCount: number;
      moveName: string;
    };
  }) => void;
  private onlineSyncAcc = 0;

  private phase: GamePhase = 'title';
  private mode: GameMode = '1p_ai';
  private teamFormat: TeamFormat = '3v3';
  private difficulty: AIDifficulty = 'warlord';
  private stage: StageId = 'onigashima';
  private areaChangeCooldown = 0;
  private weather: WeatherId = 'sunset';
  private weatherManualOverride = false;
  private graphicsQuality: GraphicsQuality = 'high';
  private smoothedFps = 60;
  private trainingDummyMode: TrainingDummyMode = 'stand';
  private trainingInfiniteCooldowns = true;
  private showcaseFocus: 1 | 2 = 1;

  private roundNumber = 1;
  private roundTimer = 99;
  private roundTransitionTimer = 0;
  private winnerSlot: 1 | 2 | null = null;

  private hitstopTimer = 0;
  private slowMoTimer = 0;
  private impactFrameMode: 'none' | 'invert' | 'bw' = 'none';
  private impactFrameTimer = 0;
  private cinematic: CinematicCutInState | null = null;
  private observationQte: ObservationQteInternal | null = null;
  private impactBurst: RadialImpactBurst | null = null;
  private impactBurstTimer = 0;

  // 3D Hero Inspection Studio state
  private inspectionStudio = false;
  private studioGroup: THREE.Group | null = null;
  private studioBgTexture: THREE.CanvasTexture | null = null;
  private studioRingMat: THREE.MeshBasicMaterial | null = null;
  private studioRimLight: THREE.DirectionalLight | null = null;
  private savedStudioSceneState: {
    background: THREE.Scene['background'];
    fog: THREE.Scene['fog'];
    arenaVisible: boolean;
    sunIntensity: number;
    hemiIntensity: number;
    rimIntensity: number;
  } | null = null;
  private studioYaw = 0.22;
  private studioAutoSpinPauseTimer = 0;

  private hakiClash: HakiClashState = {
    active: false,
    timeLeft: 0,
    maxTime: 2.5,
    p1Score: 0,
    p2Score: 0,
    balance: 0,
  };

  private floatingTexts: FloatingTextEvent[] = [];
  private nextTextId = 1;
  private banner: MatchBanner | null = null;
  private bannerTimer = 0;
  private nextBannerId = 1;
  private inputHistory: InputHistoryEntry[] = [];
  private nextHistoryId = 1;

  // Input state (continuous held vs buffered edge-triggers)
  private heldKeys = new Set<string>();
  private keyRemapper = new KeyRemapper();
  private unsubscribeSettings: (() => void) | null = null;
  private screenFlashesEnabled = true;
  private damageNumbersEnabled = true;
  private kenbunshokuPromptEnabled = true;
  private p1Buffer: InputBufferQueue;
  private p2Buffer: InputBufferQueue;
  private p1HeavyHold = 0;
  private p2HeavyHold = 0;
  private p1AwakenHold = 0;
  private p1AwakenDeTransformed = false;

  // Loop management
  private frameId = 0;
  private disposed = false;
  private lastTime = 0;
  private lastInputConsumeMs = 0;
  private elapsed = 0;
  private hudEmitAcc = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, onHudUpdate: (snapshot: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.isSoftwareGl = detectSoftwareGl();
    this.p1Buffer = new InputBufferQueue(220);
    this.p2Buffer = new InputBufferQueue(220);
  }

  public async init(initialOpts?: {
    autostart?: boolean;
    mode?: GameMode;
    p1?: CharacterId;
    p2?: CharacterId;
    stage?: StageId;
    forceGpuPipeline?: boolean;
  }): Promise<void> {
    await preloadRuntimeSpecs();
    if (this.disposed) return;

    const useGpuPipeline = !this.isSoftwareGl || Boolean(initialOpts?.forceGpuPipeline);
    const w = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight || 720);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: this.isSoftwareGl,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.84;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.35)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(w, h);
    this.container.replaceChildren();
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe8956b);
    this.scene.fog = new THREE.FogExp2(0xd98b6c, 0.0026);

    // Mandatory RoomEnvironment PBR reflections (identical on GPU & software WebGL)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // 3-Point Dramatic Warm-Key / Cool-Fill / Rim Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x2d1e17, 0.48);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffd8a8, 1.72);
    this.sunLight.position.set(24, 25, 12);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 72;
    this.sunLight.shadow.camera.left = -22;
    this.sunLight.shadow.camera.right = 22;
    this.sunLight.shadow.camera.top = 22;
    this.sunLight.shadow.camera.bottom = -22;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.15);
    this.rimLight.position.set(-22, 16, -24);
    this.scene.add(this.rimLight);

    this.cameraRig = new CameraRig(w / h);

    // Post-processing pipeline (`pmndrs/postprocessing`):
    // IMPORTANT:
    // 1) SMAAEffect and ChromaticAberrationEffect are both CONVOLUTION effects and MUST be in separate EffectPasses.
    // 2) chromaticPass is added BEFORE mainPass so mainPass is ALWAYS the last pass (enabled=true, renderToScreen=true).
    //    If the final pass in EffectComposer is disabled, nothing renders to the screen!
    if (useGpuPipeline) {
      try {
        this.composer = new EffectComposer(this.renderer, {
          frameBufferType: THREE.HalfFloatType,
        });
        this.composer.addPass(new RenderPass(this.scene, this.cameraRig.camera));

        this.chromaticEffect = new ChromaticAberrationEffect({
          offset: new THREE.Vector2(0, 0),
          radialModulation: true,
          modulationOffset: 0.16,
        });
        this.chromaticPass = new EffectPass(
          this.cameraRig.camera,
          this.chromaticEffect
        );
        this.chromaticPass.enabled = false;
        this.composer.addPass(this.chromaticPass);

        this.bloomEffect = new BloomEffect({
          intensity: 0.30,
          luminanceThreshold: 1.18,
          luminanceSmoothing: 0.22,
          mipmapBlur: true,
        });
        const smaaEffect = new SMAAEffect();
        const vignetteEffect = new VignetteEffect({
          offset: 0.38,
          darkness: 0.32,
        });
        const toneMappingEffect = new ToneMappingEffect({
          mode: ToneMappingMode.ACES_FILMIC,
        });
        const mainEffectPass = new EffectPass(
          this.cameraRig.camera,
          this.bloomEffect,
          smaaEffect,
          vignetteEffect,
          toneMappingEffect
        );
        mainEffectPass.renderToScreen = true;
        this.composer.addPass(mainEffectPass);
        this.composer.setSize(w, h);
      } catch (err) {
        console.warn('Postprocessing unavailable, falling back to direct WebGL render:', err);
        this.composer?.dispose();
        this.composer = null;
        this.bloomEffect = null;
        this.chromaticEffect = null;
        this.chromaticPass = null;
      }
    }

    const assets = await this.assetManager.loadAll(this.renderer);
    if (this.disposed) return;

    this.arena = new Arena(assets, !useGpuPipeline, () => {
      this.sound.playThunder();
      this.cameraRig.addTrauma(0.28);
    });
    this.arena.onPropShattered = (pos, kind) => {
      const debrisColor =
        this.stage === 'marineford' && kind === 'pillar'
          ? 0xbae6fd
          : this.stage === 'shibuya_neo'
            ? 0x64748b
            : this.stage === 'dressrosa'
              ? 0xfef3c7
              : kind === 'crate'
                ? 0xb45309
                : 0x94a3b8;
      const emissiveHex =
        this.stage === 'marineford' && kind === 'pillar'
          ? 0x0284c7
          : this.stage === 'shibuya_neo'
            ? 0x0ea5e9
            : 0x000000;
      this.rapierWorld.spawnPhysicalDebrisBurst(
        pos,
        kind === 'pillar' ? 10 : 7,
        debrisColor,
        emissiveHex,
        13
      );
    };
    this.scene.add(this.arena.group);

    await this.rapierWorld.init();
    this.scene.add(this.rapierWorld.group);
    await this.network.connect('grandline-local-room');

    if (initialOpts?.stage) this.stage = initialOpts.stage;
    this.arena.applyQuality(this.graphicsQuality);
    this.arena.setStage(
      this.stage,
      this.scene,
      this.sunLight,
      this.hemiLight,
      this.rimLight
    );

    this.vfx = new VFXManager(assets);
    this.scene.add(this.vfx.group);

    this.projectiles = new ProjectileManager(assets, this.vfx);
    this.scene.add(this.projectiles.group);

    if (initialOpts?.mode) this.mode = initialOpts.mode;
    if (initialOpts?.p1) {
      this.p1CharId = initialOpts.p1;
      this.p1SquadIds = buildDefaultSquad(initialOpts.p1, 1);
    }
    if (initialOpts?.p2) {
      this.p2CharId = initialOpts.p2;
      this.p2SquadIds = buildDefaultSquad(initialOpts.p2, 2);
    }

    this.rebuildFighters();
    this.attachEvents();

    if (useGpuPipeline) {
      try {
        // Temporarily make bench fighters visible during shader pre-warm so Tag Switch [Q] & Assist [E] have 0ms compile lag!
        for (const f of this.p1Squad) f.rig.root.visible = true;
        for (const f of this.p2Squad) f.rig.root.visible = true;
        this.renderer.compile(this.scene, this.cameraRig.camera);
      } catch {
        // Non-fatal shader warm-up skip
      } finally {
        this.syncSquadVisibility();
      }
    }

    this.applySettings(getSettings());
    this.unsubscribeSettings = subscribeSettings((s) => this.applySettings(s));

    if (initialOpts?.autostart) {
      this.startMatch();
    } else {
      this.setPhase('title');
      this.emitHud();
    }

    // Render frame 0 immediately
    if (this.phase === 'title') {
      this.p1.update(0.05, 0, _moveP1.set(0, 0, 0), this.p2, true, 0.38);
      this.p2.update(0.05, 0, _moveP2.set(0, 0, 0), this.p1, true, -0.42);
      this.cameraRig.updateTitleShowcase(
        1.0,
        0,
        this.p1.position,
        this.p2.position,
        this.showcaseFocus
      );
    } else {
      this.p1.update(0.05, 0, _moveP1.set(0, 0, 0), this.p2, this.mode === 'training');
      this.p2.update(0.05, 0, _moveP2.set(0, 0, 0), this.p1, this.mode === 'training');
      this.cameraRig.updateCombat(1.0, this.p1.position, this.p2.position, false);
    }
    this.renderScene(0.016);

    this.lastTime = performance.now();
    this.scheduleNextFrame();
  }

  private triggerChromaticPunch(peak = 0.008, durationSec = 0.25): void {
    this.chromaTween?.kill();
    this.chromaticState.amount = Math.max(this.chromaticState.amount, peak);
    this.chromaTween = gsap.to(this.chromaticState, {
      amount: 0,
      duration: durationSec,
      ease: 'power2.out',
    });
  }

  private renderScene(dt: number): void {
    if (this.composer && this.graphicsQuality !== 'low') {
      if (this.chromaticEffect && this.chromaticPass) {
        const amt = this.chromaticState.amount;
        const active = amt > 0.0001;
        this.chromaticPass.enabled = active;
        if (active) {
          this.chromaticEffect.offset.set(amt, amt * 0.72);
        }
      }
      try {
        this.composer.render(dt);
        return;
      } catch {
        this.composer.dispose();
        this.composer = null;
        this.chromaticPass = null;
      }
    }
    this.renderer.render(this.scene, this.cameraRig.camera);
  }

  private syncSquadVisibility(): void {
    this.p1Squad.forEach((f, idx) => {
      f.rig.root.visible =
        idx === this.p1ActiveIdx ||
        (!this.inspectionStudio &&
          this.teamFormat === '3v3' &&
          this.p1Assist?.fighter === f);
    });
    this.p2Squad.forEach((f, idx) => {
      if (this.inspectionStudio) {
        f.rig.root.visible = false;
        return;
      }
      f.rig.root.visible =
        idx === this.p2ActiveIdx ||
        (this.teamFormat === '3v3' && this.p2Assist?.fighter === f);
    });
  }

  private clearActiveAssists(): void {
    if (this.p1Assist) {
      this.p1Assist.fighter.activeAttack = null;
      this.p1Assist.fighter.elasticLimbs?.cancelAll();
      this.p1Assist = null;
    }
    if (this.p2Assist) {
      this.p2Assist.fighter.activeAttack = null;
      this.p2Assist.fighter.elasticLimbs?.cancelAll();
      this.p2Assist = null;
    }
    this.syncSquadVisibility();
  }

  private rebuildFighters(): void {
    this.p1Squad[0]?.attachCustomVrm(null);
    this.customP1UniversalOwner?.attachUniversalAvatar(null);
    this.customP2UniversalOwner?.attachUniversalAvatar(null);
    this.p1Squad[0]?.attachUniversalAvatar(null);
    this.p2Squad[0]?.attachUniversalAvatar(null);
    this.customP1UniversalOwner = null;
    this.customP2UniversalOwner = null;
    for (const f of this.p1Squad) this.scene.remove(f.rig.root);
    for (const f of this.p2Squad) this.scene.remove(f.rig.root);
    this.p1Squad = [];
    this.p2Squad = [];
    this.p1Assist = null;
    this.p2Assist = null;
    this.p1ActiveIdx = 0;
    this.p2ActiveIdx = 0;
    this.p1SwitchCd = 0;
    this.p2SwitchCd = 0;
    this.p1AssistCd = 0;
    this.p2AssistCd = 0;

    const callbacks = {
      onFloatingText: (
        worldPos: THREE.Vector3,
        text: string,
        color: string,
        scale = 1,
        subtext?: string
      ) => this.spawnFloatingText(worldPos, text, color, scale, subtext),
      onBanner: (title: string, subtitle: string, accent: string) =>
        this.showBanner(title, subtitle, accent),
      onCameraZoom: (pos: THREE.Vector3, yaw: number, duration: number, dist?: number) =>
        this.cameraRig.triggerCinematicZoom(pos, yaw, duration, dist),
      onCameraTrauma: (amount: number) => this.cameraRig.addTrauma(amount),
      onImpactFrame: (mode: 'invert' | 'bw', durationMs: number) => {
        if (!this.screenFlashesEnabled) return;
        this.impactFrameMode = mode;
        this.impactFrameTimer = durationMs / 1000;
        this.triggerChromaticPunch(0.007, 0.24);
      },
      onPropImpact: (pos: THREE.Vector3, radius: number, damage: number) => {
        if (this.arena.checkPropImpact(pos, radius, damage)) {
          this.sound.playPunchHeavy();
          this.cameraRig.addTrauma(0.25);
        }
      },
      onGroundImpact: (pos: THREE.Vector3, scale: number, glowHex: number) => {
        this.arena.spawnGroundCrack(pos, scale, glowHex);
        this.rapierWorld.spawnPhysicalDebrisBurst(pos, 8, 0x94a3b8, glowHex, 12);
        const gear5Active =
          (this.p1?.spec.id === 'luffy' && this.p1.formIndex === 4) ||
          (this.p2?.spec.id === 'luffy' && this.p2.formIndex === 4);
        if (gear5Active) {
          this.arena.rubberShader.spawnImpulse(pos, Math.max(6.2, scale * 1.45), 1.0);
        }
      },
      onTriggerUltimateCinematic: (
        casterSlot: 1 | 2,
        skillName: string,
        subtitle: string,
        accent: string
      ) => {
        const caster = casterSlot === 1 ? this.p1 : this.p2;
        const victim = casterSlot === 1 ? this.p2 : this.p1;
        this.cinematic = {
          active: true,
          casterSlot,
          characterId: caster.spec.id,
          casterName: caster.spec.name,
          formIndex: caster.formIndex,
          subMode: caster.subMode,
          skillName,
          subtitle,
          accent,
          isGear5: caster.spec.id === 'luffy' && caster.formIndex === 4,
          elapsed: 0,
          duration: 2.65,
        };
        this.cameraRig.triggerUltimateSequence(
          caster.position,
          victim.position,
          caster.facingYaw,
          2.65
        );
        this.triggerChromaticPunch(0.0085, 0.32);

        // Kenbunshoku ("Haki Quan Sát Cấp Cao") Ultimate Dodge QTE check
        const defender = victim;
        const eligible =
          this.kenbunshokuPromptEnabled &&
          this.phase === 'playing' &&
          defender.rage >= 150 &&
          defender.state !== 'ko' &&
          defender.state !== 'ultimate' &&
          !this.observationQte;
        if (eligible) {
          const isHumanDefender = defender.slot === 1 || this.mode === '2p_local';
          if (isHumanDefender) {
            this.observationQte = {
              active: true,
              phase: 'prompt',
              defenderSlot: defender.slot,
              casterSlot,
              isHumanDefender: true,
              stageTimeLeft: 0.9,
              stageDuration: 0.9,
              sequence: [],
              sequenceIndex: 0,
              dragValue: 0,
              dragZoneStart: 0.5,
              dragZoneEnd: 0.66,
              timingRing: 1.0,
              timingTargetMin: 0.3,
              timingTargetMax: 0.42,
              rageCost: 150,
              holdingDragKey: false,
            };
          } else if (this.mode !== 'training' || this.trainingDummyMode === 'cpu_spar') {
            const chance =
              this.difficulty === 'yonko'
                ? 0.35
                : this.difficulty === 'warlord'
                  ? 0.18
                  : 0;
            if (Math.random() < chance) {
              defender.rage = Math.max(0, defender.rage - 150);
              defender.haki = (defender.rage / MAX_RAGE) * 100;
              this.executeObservationDodge(defender, caster);
            }
          }
        }
        this.emitHud();
      },
      onTriggerTsunami: (durationSec: number) => {
        this.arena.triggerTsunamiFlood(durationSec);
        this.sound.playWaterSplash();
        this.cameraRig.addTrauma(0.75);
      },
      onAwakeningChanged: (slot: 1 | 2, awakened: boolean) => {
        if (slot === 1) {
          this.sound.setAwakenedTempo(awakened);
        }
      },
      onFormChanged: (slot: 1 | 2) => {
        void this.refreshStudioModelOverrides(slot);
      },
      onLogInput: (slot: 1 | 2, keys: string, label: string) => {
        if (slot === 1 && this.mode === 'training') {
          this.inputHistory.unshift({
            id: this.nextHistoryId++,
            keys,
            label,
            time: performance.now(),
          });
          if (this.inputHistory.length > 8) this.inputHistory.pop();
        }
      },
    };

    this.p1CharId = this.p1SquadIds[0];
    this.p2CharId = this.p2SquadIds[0];

    for (let i = 0; i < 3; i++) {
      const f1 = new Fighter(
        1,
        getCharacterSpec(this.p1SquadIds[i]),
        this.assetManager.assets,
        this.vfx,
        this.sound,
        this.projectiles,
        callbacks
      );
      const savedLoadout = this.p1LoadoutMap.get(this.p1SquadIds[i]);
      if (savedLoadout) {
        const target = f1 as FighterLoadoutTarget;
        target.setEquippedSkin(savedLoadout.skinId);
        target.maxUnlockedFormTier = savedLoadout.maxUnlockedFormTier;
        target.setSkillVariants(savedLoadout.skill1VariantId, savedLoadout.skill2VariantId);
        target.setEquippedRunes(
          savedLoadout.equippedRuneIds,
          savedLoadout.runeLevels,
          savedLoadout.unlockedRuneRings
        );
        target.setEquippedScrolls?.(savedLoadout.equippedScrollIds ?? {});
        target.setEquippedCustomSkills?.(savedLoadout.equippedCustomSkills ?? []);
        target.setEquippedComboTechs?.(savedLoadout.equippedComboTechs ?? []);
      }
      if (
        i === 0 &&
        this.customP1UniversalAvatar &&
        this.customP1UniversalCharId === this.p1SquadIds[0] &&
        (this.customP1ManualUpload ||
          (f1.formIndex === 0 &&
            (this.customP1UniversalAvatar.sourceKey !== LUFFY_BASE_FBX_MODEL_PATH ||
              f1.equippedSkinId === 'skin_default')))
      ) {
        f1.attachUniversalAvatar(this.customP1UniversalAvatar);
        this.customP1UniversalOwner = f1;
      } else if (i === 0 && this.customP1Vrm && this.customP1UniversalCharId === this.p1SquadIds[0]) {
        f1.attachCustomVrm(this.customP1Vrm);
      }
      this.p1Squad.push(f1);
      this.scene.add(f1.rig.root);

      const f2 = new Fighter(
        2,
        getCharacterSpec(this.p2SquadIds[i]),
        this.assetManager.assets,
        this.vfx,
        this.sound,
        this.projectiles,
        callbacks
      );
      if (
        i === 0 &&
        this.customP2UniversalAvatar &&
        this.customP2UniversalCharId === this.p2SquadIds[0] &&
        f2.formIndex === 0 &&
        (this.customP2UniversalAvatar.sourceKey !== LUFFY_BASE_FBX_MODEL_PATH ||
          f2.equippedSkinId === 'skin_default')
      ) {
        f2.attachUniversalAvatar(this.customP2UniversalAvatar);
        this.customP2UniversalOwner = f2;
      }
      this.p2Squad.push(f2);
      this.scene.add(f2.rig.root);
    }

    this.p1 = this.p1Squad[0];
    this.p2 = this.p2Squad[0];

    const isTraining = this.mode === 'training';
    for (const f1 of this.p1Squad) f1.resetForRound(-5.2, Math.PI / 2, isTraining);
    for (const f2 of this.p2Squad) f2.resetForRound(5.2, -Math.PI / 2, isTraining);

    if (this.phase !== 'playing') {
      if (this.inspectionStudio) {
        this.p1.resetForRound(0, this.studioYaw, isTraining);
        this.p1.position.set(0, 0, 0);
        this.p1.rig.root.position.set(0, 0, 0);
        this.p1.rig.root.rotation.y = this.studioYaw;
      } else {
        this.p1.resetForRound(-2.35, 0.36, isTraining);
        this.p1.position.z = 2.2;
        this.p1.rig.root.position.copy(this.p1.position);
        this.p2.resetForRound(2.45, -0.4, isTraining);
        this.p2.position.z = 1.0;
        this.p2.rig.root.position.copy(this.p2.position);
      }
    }

    this.syncSquadVisibility();
    void this.refreshStudioModelOverrides();
  }

  public async loadCustomVrmForP1(source: File | string): Promise<void> {
    try {
      this.sound.unlock();
      const fileName = typeof source === 'string' ? source : source.name;
      const lower = fileName.toLowerCase();
      if (
        lower.endsWith('.glb') ||
        lower.endsWith('.gltf') ||
        lower.endsWith('.fbx')
      ) {
        const uniAvatar = await loadUniversalAnimeAvatar({
          source,
          fileName,
          formKey: `${this.p1CharId}_custom`,
          targetHeight: this.p1CharId === 'kaido' ? 3.45 : 2.45,
          rimHex: '#38bdf8',
        });
        if (this.disposed) {
          uniAvatar.dispose();
          return;
        }
        this.clearCustomVrmForP1();
        this.customP1UniversalAvatar = uniAvatar;
        this.customP1UniversalOwner = this.p1 ?? null;
        this.customP1UniversalCharId = this.p1CharId;
        this.customP1ManualUpload = true;
        this.p1?.attachUniversalAvatar(uniAvatar);
        this.sound.playHakiClash();
        if (this.p1) {
          this.vfx.spawnShockwave(this.p1.position, 0x38bdf8, 0.8, 6.2, 0.42);
          this.showBanner('3D ANIME MODEL LOADED!', uniAvatar.name, '#38bdf8');
        }
        this.emitHud();
        return;
      }

      const avatar = await loadVrmAvatar(source);
      if (this.disposed) {
        avatar.dispose();
        return;
      }
      this.clearCustomVrmForP1();
      this.customP1Vrm = avatar;
      this.customP1UniversalCharId = this.p1CharId;
      this.customP1ManualUpload = true;
      this.p1?.attachCustomVrm(avatar);
      this.sound.playHakiClash();
      if (this.p1) {
        this.vfx.spawnShockwave(this.p1.position, 0x38bdf8, 0.8, 6.2, 0.42);
        this.showBanner('CUSTOM VRM LOADED!', avatar.name, '#38bdf8');
      }
      this.emitHud();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid 3D model file';
      this.showBanner('MODEL LOAD FAILED', msg, '#ef4444');
      this.emitHud();
    }
  }

  public clearCustomVrmForP1(): void {
    let hadAny = false;
    if (this.customP1Vrm) {
      this.p1?.attachCustomVrm(null);
      this.customP1Vrm.dispose();
      this.customP1Vrm = null;
      hadAny = true;
    }
    if (this.customP1UniversalAvatar) {
      this.customP1UniversalOwner?.attachUniversalAvatar(null);
      this.p1?.attachUniversalAvatar(null);
      this.customP1UniversalAvatar.dispose();
      this.customP1UniversalAvatar = null;
      this.customP1UniversalOwner = null;
      hadAny = true;
    }
    this.customP1UniversalCharId = null;
    this.customP1ManualUpload = false;
    if (hadAny) {
      this.sound.playUiClick(0.95);
      this.emitHud();
    }
  }

  private async syncSlotModelOverride(
    slot: 1 | 2,
    manifest: ModelManifestFile
  ): Promise<void> {
    if (this.disposed) return;
    const fighter = slot === 1 ? this.p1 : this.p2;
    if (!fighter) return;
    if (slot === 1 && this.customP1Vrm) return;

    const reqVersion =
      slot === 1 ? ++this.p1ModelReqVersion : ++this.p2ModelReqVersion;
    const currentAvatar =
      slot === 1 ? this.customP1UniversalAvatar : this.customP2UniversalAvatar;
    const currentOwner =
      slot === 1 ? this.customP1UniversalOwner : this.customP2UniversalOwner;
    const currentCharId =
      slot === 1 ? this.customP1UniversalCharId : this.customP2UniversalCharId;
    const isManualUpload = slot === 1 && this.customP1ManualUpload;

    const formKey = resolveCanonicalFormKey(fighter.currentForm.id, fighter.subMode);
    const rawManifestPath = manifest.forms[formKey]?.modelPath ?? null;
    const expectedPath =
      rawManifestPath === LUFFY_BASE_FBX_MODEL_PATH &&
      fighter.equippedSkinId !== 'skin_default'
        ? null
        : rawManifestPath;

    const alreadyMatches =
      Boolean(currentAvatar) &&
      currentOwner === fighter &&
      currentCharId === fighter.spec.id &&
      (isManualUpload ||
        (expectedPath !== null && currentAvatar?.sourceKey === expectedPath));

    if (alreadyMatches) return;

    // Immediately detach mismatched non-manual avatar so Gears 2-5 or custom 3D Outfits show on the very same frame
    if (currentAvatar && !isManualUpload) {
      currentOwner?.attachUniversalAvatar(null);
      fighter.attachUniversalAvatar(null);
      currentAvatar.dispose();
      if (slot === 1) {
        this.customP1UniversalAvatar = null;
        this.customP1UniversalOwner = null;
        this.customP1UniversalCharId = null;
        this.emitHud();
      } else {
        this.customP2UniversalAvatar = null;
        this.customP2UniversalOwner = null;
        this.customP2UniversalCharId = null;
      }
    }

    const override = await tryLoadFormModelOverride(
      fighter.spec.id,
      fighter.currentForm.id,
      fighter.subMode,
      fighter.equippedSkinId
    );
    const latestVersion =
      slot === 1 ? this.p1ModelReqVersion : this.p2ModelReqVersion;
    const currentLead = slot === 1 ? this.p1 : this.p2;
    if (this.disposed || currentLead !== fighter || reqVersion !== latestVersion) {
      override?.dispose();
      return;
    }

    if (override) {
      const staleAvatar =
        slot === 1 ? this.customP1UniversalAvatar : this.customP2UniversalAvatar;
      const staleOwner =
        slot === 1 ? this.customP1UniversalOwner : this.customP2UniversalOwner;
      if (staleAvatar) {
        staleOwner?.attachUniversalAvatar(null);
        fighter.attachUniversalAvatar(null);
        staleAvatar.dispose();
      }
      if (slot === 1) {
        this.customP1UniversalAvatar = override;
        this.customP1UniversalOwner = fighter;
        this.customP1UniversalCharId = fighter.spec.id;
        this.customP1ManualUpload = false;
        fighter.attachUniversalAvatar(override);
        this.emitHud();
      } else {
        this.customP2UniversalAvatar = override;
        this.customP2UniversalOwner = fighter;
        this.customP2UniversalCharId = fighter.spec.id;
        fighter.attachUniversalAvatar(override);
      }
    }
  }

  public async refreshStudioModelOverrides(slot?: 1 | 2): Promise<void> {
    if (this.disposed || !this.p1) return;
    try {
      const manifest = await loadModelManifest();
      if (this.disposed) return;
      if (slot === 1) {
        await this.syncSlotModelOverride(1, manifest);
      } else if (slot === 2) {
        await this.syncSlotModelOverride(2, manifest);
      } else {
        await Promise.all([
          this.syncSlotModelOverride(1, manifest),
          this.syncSlotModelOverride(2, manifest),
        ]);
      }
    } catch {
      // Fall back cleanly to procedural rig
    }
  }

  public applyPlayerLoadout(
    fighterId: CharacterId,
    loadout: {
      skinId: string;
      maxUnlockedFormTier: number;
      skill1VariantId: string;
      skill2VariantId: string;
      equippedRuneIds?: (string | null)[];
      runeLevels?: Record<string, number>;
      unlockedRuneRings?: number;
      equippedScrollIds?: Partial<Record<ScrollSlot, string>>;
      equippedCustomSkills?: CustomSkillBinding[];
      equippedComboTechs?: string[];
    }
  ): void {
    this.p1LoadoutMap.set(fighterId, loadout);
    for (const f of this.p1Squad) {
      if (f.spec.id === fighterId) {
        const target = f as FighterLoadoutTarget;
        target.setEquippedSkin(loadout.skinId);
        target.maxUnlockedFormTier = loadout.maxUnlockedFormTier;
        target.setSkillVariants(loadout.skill1VariantId, loadout.skill2VariantId);
        target.setEquippedRunes(
          loadout.equippedRuneIds,
          loadout.runeLevels,
          loadout.unlockedRuneRings
        );
        target.setEquippedScrolls?.(loadout.equippedScrollIds ?? {});
        target.setEquippedCustomSkills?.(loadout.equippedCustomSkills ?? []);
        target.setEquippedComboTechs?.(loadout.equippedComboTechs ?? []);
      }
    }
    void this.refreshStudioModelOverrides(1);
    this.emitHud();
  }

  private ensureStudioGroup(): void {
    if (this.studioGroup) return;

    const group = new THREE.Group();
    group.name = 'inspection_studio_group';

    // Deep navy-indigo radial studio backdrop texture (#101a33 center -> #03050b edge)
    const bgCanvas = document.createElement('canvas');
    bgCanvas.width = 512;
    bgCanvas.height = 512;
    const ctx = bgCanvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(256, 232, 24, 256, 256, 290);
      grad.addColorStop(0, '#101a33');
      grad.addColorStop(0.55, '#070c1a');
      grad.addColorStop(1, '#03050b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 512, 512);
    }
    const bgTex = new THREE.CanvasTexture(bgCanvas);
    bgTex.colorSpace = THREE.SRGBColorSpace;
    this.studioBgTexture = bgTex;

    // Dark metallic turntable disc (radius 3)
    const discGeo = new THREE.CylinderGeometry(3.0, 3.16, 0.24, 64);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x0b1224,
      metalness: 0.72,
      roughness: 0.28,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = -0.12;
    disc.receiveShadow = true;
    group.add(disc);

    // Inner subtle concentric guide ring
    const innerGeo = new THREE.RingGeometry(2.12, 2.18, 64);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x334155,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.55,
    });
    const innerRing = new THREE.Mesh(innerGeo, innerMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.006;
    group.add(innerRing);

    // Subtle glowing accent torus ring around turntable edge
    const torusGeo = new THREE.TorusGeometry(3.01, 0.045, 16, 80);
    const torusMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.85,
    });
    this.studioRingMat = torusMat;
    const torus = new THREE.Mesh(torusGeo, torusMat);
    torus.rotation.x = Math.PI / 2;
    torus.position.y = 0.012;
    group.add(torus);

    // Studio 3-point lighting: warm front-left key (1.5), hero-accent rim (1.1), clean hemi fill
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.5);
    keyLight.position.set(-6, 7.5, 9);
    group.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rimLight.position.set(5, 5.5, -8.5);
    this.studioRimLight = rimLight;
    group.add(rimLight);

    const fillHemi = new THREE.HemisphereLight(0x93c5fd, 0x090e1c, 0.85);
    group.add(fillHemi);

    group.visible = false;
    this.studioGroup = group;
    this.scene.add(group);
  }

  private syncStudioAccentColor(): void {
    if (!this.p1) return;
    const hexStr = FIGHTER_CATALOG[this.p1.spec.id]?.accentColor ?? '#38bdf8';
    const col = new THREE.Color(hexStr);
    this.studioRingMat?.color.copy(col);
    this.studioRimLight?.color.copy(col);
  }

  public setInspectionStudio(enabled: boolean): void {
    if (!this.scene || !this.cameraRig || !this.arena) return;
    if (this.inspectionStudio === enabled) return;
    this.inspectionStudio = enabled;

    const w = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight || 720);

    if (enabled) {
      this.ensureStudioGroup();
      this.savedStudioSceneState = {
        background: this.scene.background,
        fog: this.scene.fog,
        arenaVisible: this.arena.group.visible,
        sunIntensity: this.sunLight.intensity,
        hemiIntensity: this.hemiLight.intensity,
        rimIntensity: this.rimLight.intensity,
      };
      this.scene.background = this.studioBgTexture;
      this.scene.fog = null;
      this.arena.group.visible = false;
      this.rapierWorld.group.visible = false;
      this.sunLight.intensity = 0.25;
      this.hemiLight.intensity = 0.22;
      this.rimLight.intensity = 0.18;
      if (this.studioGroup) this.studioGroup.visible = true;

      this.studioYaw = 0.22;
      this.studioAutoSpinPauseTimer = 0;
      if (this.p1) {
        this.p1.position.set(0, 0, 0);
        this.p1.velocity.set(0, 0, 0);
        this.p1.facingYaw = this.studioYaw;
        this.p1.rig.root.position.set(0, 0, 0);
        this.p1.rig.root.rotation.y = this.studioYaw;
        this.syncStudioAccentColor();
      }
      this.syncSquadVisibility();
      this.cameraRig.setInspectionViewOffset(true, w, h);
    } else {
      if (this.studioGroup) this.studioGroup.visible = false;
      this.rapierWorld.group.visible = true;
      if (this.savedStudioSceneState) {
        this.scene.background = this.savedStudioSceneState.background;
        this.scene.fog = this.savedStudioSceneState.fog;
        this.arena.group.visible = this.savedStudioSceneState.arenaVisible;
        this.sunLight.intensity = this.savedStudioSceneState.sunIntensity;
        this.hemiLight.intensity = this.savedStudioSceneState.hemiIntensity;
        this.rimLight.intensity = this.savedStudioSceneState.rimIntensity;
        this.savedStudioSceneState = null;
      } else {
        this.arena.group.visible = true;
        this.arena.setStage(
          this.stage,
          this.scene,
          this.sunLight,
          this.hemiLight,
          this.rimLight
        );
      }
      this.cameraRig.setInspectionViewOffset(false, w, h);
      if (this.phase !== 'playing' && this.p1 && this.p2) {
        const isTraining = this.mode === 'training';
        this.p1.resetForRound(-2.35, 0.36, isTraining);
        this.p1.position.z = 2.2;
        this.p1.rig.root.position.copy(this.p1.position);
        this.p2.resetForRound(2.45, -0.4, isTraining);
        this.p2.position.z = 1.0;
        this.p2.rig.root.position.copy(this.p2.position);
      }
      this.syncSquadVisibility();
    }
    this.emitHud();
  }

  public rotateInspectionModel(deltaYaw: number): void {
    this.studioYaw += deltaYaw;
    this.studioAutoSpinPauseTimer = 3.0;
    if (this.inspectionStudio && this.p1) {
      this.p1.facingYaw = this.studioYaw;
      this.p1.rig.root.rotation.y = this.studioYaw;
    }
  }

  public zoomInspectionModel(delta: number): void {
    this.cameraRig?.adjustInspectionZoom(delta);
  }

  public resetInspectionZoom(): void {
    this.studioYaw = 0;
    this.cameraRig?.resetInspectionZoom();
    if (this.inspectionStudio && this.p1) {
      this.p1.facingYaw = 0;
      this.p1.rig.root.rotation.y = 0;
    }
  }

  public zoomTitleCamera(delta: number): void {
    this.cameraRig?.adjustTitleZoom(delta);
  }

  public previewShowcaseFighterForm(
    fighterId: CharacterId,
    formTier: number,
    subMode: 'boundman' | 'snakeman' = 'boundman',
    skinId?: string
  ): void {
    if (!this.p1) return;
    this.sound.unlock();
    if (this.p1CharId !== fighterId) {
      this.selectSquadMember(1, 0, fighterId);
    }
    const targetFighter = this.p1;
    if (!targetFighter) return;
    const clampedTier = Math.max(0, Math.min(targetFighter.spec.forms.length - 1, formTier));
    const prevTier = targetFighter.formIndex;
    const prevSubMode = targetFighter.subMode;
    if (fighterId === 'luffy' && clampedTier === 3) {
      targetFighter.subMode = subMode;
    }
    if (skinId) {
      targetFighter.setEquippedSkin(skinId);
    }

    const isSubModeSwitch =
      fighterId === 'luffy' && clampedTier === 3 && prevTier === 3 && prevSubMode !== subMode;

    if (this.inspectionStudio) {
      // Studio turntable: ALWAYS apply exact formTier & subMode immediately so Boundman <-> Snakeman never gets blocked!
      targetFighter.formIndex = clampedTier;
      targetFighter.subMode = subMode;
      targetFighter.rig.applyFormVisual(clampedTier, subMode);
      if (targetFighter.equippedSkinId !== 'skin_default') {
        targetFighter.rig.applySkinOverride?.(targetFighter.equippedSkinId);
      }
      targetFighter.syncScale();
      targetFighter.position.set(0, 0, 0);
      targetFighter.facingYaw = this.studioYaw;
      targetFighter.rig.root.position.set(0, 0, 0);
      targetFighter.rig.root.rotation.y = this.studioYaw;
      this.syncStudioAccentColor();
      if (clampedTier > 0) {
        this.sound.playTransformBurst(clampedTier);
      }
    } else if (isSubModeSwitch) {
      targetFighter.rig.applyFormVisual(clampedTier, subMode);
      if (targetFighter.equippedSkinId !== 'skin_default') {
        targetFighter.rig.applySkinOverride?.(targetFighter.equippedSkinId);
      }
      targetFighter.syncScale();
      this.sound.playGear2Steam();
      this.cameraRig.triggerGsapAwakeningOrbit(targetFighter.position, targetFighter.facingYaw, 0.85);
    } else {
      const ok = targetFighter.tryTransform(clampedTier, this.p2, true, true);
      if (!ok) {
        targetFighter.rig.applyFormVisual(clampedTier, subMode);
        if (targetFighter.equippedSkinId !== 'skin_default') {
          targetFighter.rig.applySkinOverride?.(targetFighter.equippedSkinId);
        }
        targetFighter.syncScale();
      }
      this.cameraRig.triggerGsapAwakeningOrbit(targetFighter.position, targetFighter.facingYaw, 0.9);
    }

    // Distinct showcase VFX between Gear 4 Boundman (giant pressurized white-crimson steam) vs Snakeman (crimson-violet lightning coils)!
    if (fighterId === 'luffy' && clampedTier === 3) {
      if (subMode === 'snakeman') {
        this.vfx.spawnShockwave(targetFighter.position, 0xf43f5e, 0.65, 5.2, 0.34);
        this.vfx.spawnHakiLightningBurst(targetFighter.position, 10, 0xc026d3);
        this.vfx.spawnSteamOrNikaClouds(targetFighter.position, 6, 0x1e0510, 2.8);
      } else {
        this.vfx.spawnShockwave(targetFighter.position, 0xdc2626, 1.05, 6.4, 0.42);
        this.vfx.spawnEnergyPillar(targetFighter.position, 0xdc2626, 2.5, 16, 0.48);
        this.vfx.spawnSteamOrNikaClouds(targetFighter.position, 12, 0xf8fafc, 4.2);
      }
    } else {
      this.vfx.spawnShockwave(targetFighter.position, targetFighter.getFormAccentHex(), 0.85, 5.6, 0.36);
    }
    void this.refreshStudioModelOverrides();
    this.emitHud();
  }

  public setShowcaseSkin(slot: 1 | 2, skinId: string): void {
    const f = slot === 1 ? this.p1 : this.p2;
    if (!f) return;
    f.setEquippedSkin(skinId);
    this.vfx.spawnShockwave(f.position, f.getFormAccentHex(), 0.75, 4.6, 0.3);
    void this.refreshStudioModelOverrides(slot);
    this.emitHud();
  }

  public triggerShowcaseTestAwaken(): void {
    if (!this.p1) return;
    this.sound.unlock();
    const maxTier = Math.max(0, this.p1.spec.forms.length - 1);
    const nextTier = this.p1.formIndex >= maxTier ? 0 : this.p1.formIndex + 1;
    this.p1.tryTransform(nextTier, this.p2, true, true);
    this.cameraRig.triggerGsapAwakeningOrbit(this.p1.position, this.p1.facingYaw, 0.95);
    this.vfx.spawnShockwave(this.p1.position, this.p1.getFormAccentHex(), 0.85, 5.8, 0.38);
    void this.refreshStudioModelOverrides();
    this.emitHud();
  }

  public toggleVideoRecording(): boolean {
    if (!this.renderer) return false;
    if (this.isRecordingVideo && this.mediaRecorder) {
      this.mediaRecorder.stop();
      this.isRecordingVideo = false;
      this.showBanner('ĐÃ LƯU VIDEO WEBM!', 'TỰ ĐỘNG TẢI VỀ MÁY', '#22c55e');
      this.emitHud();
      return false;
    }

    try {
      const canvas = this.renderer.domElement;
      const stream = canvas.captureStream(60);
      const mimeCandidates = [
        'video/webm;codecs=vp9',
        'video/webm;codecs=vp8',
        'video/webm',
      ];
      const mimeType =
        mimeCandidates.find((m) =>
          typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)
        ) ?? '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000 })
        : new MediaRecorder(stream);

      this.recordedChunks = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.recordedChunks.push(ev.data);
        }
      };
      recorder.onstop = () => {
        if (this.recordedChunks.length === 0) return;
        const blob = new Blob(this.recordedChunks, { type: mimeType || 'video/webm' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `grand-line-duel-${Date.now()}.webm`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 5000);
      };

      recorder.start(250);
      this.mediaRecorder = recorder;
      this.isRecordingVideo = true;
      this.showBanner('ĐANG QUAY CINEMATIC [F9]', 'NHẤN [F9] LẦN NỮA ĐỂ LƯU WEBM', '#ef4444');
      this.emitHud();
      return true;
    } catch {
      this.showBanner('TRÌNH DUYỆT KHÔNG HỖ TRỢ QUAY VIDEO', 'HÃY DÙNG CHROME / EDGE', '#f59e0b');
      this.emitHud();
      return false;
    }
  }

  public startOnlineMatch(
    pkt: Extract<ServerWsPacket, { type: 'match_start' }>,
    localUid: string
  ): void {
    this.onlineMode = pkt.mode;
    this.bossRaidHud = null;
    this.treasureRushHud = null;
    this.arena?.syncBossTelegraphs(null);
    this.arena?.syncTreasureZones(null);

    const validStages: StageId[] = [
      'grandline',
      'onigashima',
      'marineford',
      'shibuya_neo',
      'dressrosa',
    ];
    if (validStages.includes(pkt.stageId as StageId)) {
      this.stage = pkt.stageId as StageId;
      this.arena?.setStage(
        this.stage,
        this.scene,
        this.sunLight,
        this.hemiLight,
        this.rimLight
      );
    }

    const me =
      pkt.players.find((p) => p.profile.uid === localUid) ?? pkt.players[0];
    const opp =
      pkt.players.find((p) => p.team !== (me?.team ?? 1)) ??
      pkt.players.find((p) => p.profile.uid !== localUid);

    this.mode = '1p_ai';
    this.teamFormat = pkt.mode === 'RANKED_TAG_3V3' ? '3v3' : '1v1';
    this.difficulty =
      pkt.mode === 'COOP_BOSS_RAID' ? 'yonko' : 'warlord';

    if (me) {
      this.p1SquadIds = me.squadIds ?? buildDefaultSquad(me.fighterId, 1);
      this.p1SquadIds[0] = me.fighterId;
      this.p1CharId = me.fighterId;
    }

    if (pkt.mode === 'COOP_BOSS_RAID') {
      this.p2SquadIds = buildDefaultSquad('kaido', 2);
      this.p2CharId = 'kaido';
    } else if (opp) {
      this.p2SquadIds = opp.squadIds ?? buildDefaultSquad(opp.fighterId, 2);
      this.p2SquadIds[0] = opp.fighterId;
      this.p2CharId = opp.fighterId;
    }

    this.rebuildFighters();
    if (me?.skinId) {
      this.p1.setEquippedSkin(me.skinId);
    }
    if (opp?.skinId && pkt.mode !== 'COOP_BOSS_RAID') {
      this.p2.setEquippedSkin(opp.skinId);
    }

    this.startMatch();
    if (pkt.mode === 'COOP_BOSS_RAID') {
      this.p2.maxHp = 6000;
      this.p2.hp = 6000;
      this.p2.trailHp = 6000;
      this.p2.tryTransform(1, this.p1, true);
      this.showBanner('SĂN BOSS TỨ HOÀNG!', 'NÉ VÒNG ĐỎ AOE · HẠ BOSS NHẬN +25% VÀNG MVP', '#ef4444');
    } else if (pkt.mode === 'TREASURE_RUSH_2V2') {
      this.roundTimer = 180;
      this.showBanner('CƯỚP KHO BÁU 2V2!', 'CHIẾM 3 RƯƠNG A · B · C ĐẠT 100 ĐIỂM!', '#facc15');
    }
    this.emitHud();
  }

  public applyOnlineRoomSnapshot(
    pkt: Extract<ServerWsPacket, { type: 'room_snapshot' }>,
    localUid: string
  ): void {
    if (this.phase !== 'playing' || !this.onlineMode) return;

    if (pkt.bossRaid) {
      this.bossRaidHud = pkt.bossRaid;
      this.arena?.syncBossTelegraphs(pkt.bossRaid.telegraphs);
      if (this.p2) {
        this.p2.maxHp = pkt.bossRaid.maxHp;
        this.p2.hp = Math.max(0, pkt.bossRaid.hp);
        if (pkt.bossRaid.phase >= 3 && this.p2.formIndex < 3) {
          this.p2.tryTransform(3, this.p1, true);
        } else if (pkt.bossRaid.phase === 2 && this.p2.formIndex < 2) {
          this.p2.tryTransform(2, this.p1, true);
        }
        if (pkt.bossRaid.hp <= 0 && this.roundTransitionTimer <= 0) {
          this.p2.roundsWon = 0;
          this.p1.roundsWon = 1;
          this.handleRoundKO(this.p1, this.p2);
        }
      }
    }

    if (pkt.treasureRush) {
      this.treasureRushHud = pkt.treasureRush;
      this.roundTimer = pkt.treasureRush.timeRemainingSec;
      this.arena?.syncTreasureZones(pkt.treasureRush.zones);
      if (
        (pkt.treasureRush.team1Points >= 100 ||
          pkt.treasureRush.team2Points >= 100 ||
          pkt.treasureRush.timeRemainingSec <= 0) &&
        this.roundTransitionTimer <= 0
      ) {
        const team1Won = pkt.treasureRush.team1Points >= pkt.treasureRush.team2Points;
        const winF = team1Won ? this.p1 : this.p2;
        const loseF = team1Won ? this.p2 : this.p1;
        winF.roundsWon = 1;
        this.handleRoundKO(winF, loseF);
      }
    }

    // Reconcile non-bot remote human opponent smoothly when playing PvP
    const remoteOpp = pkt.actors.find(
      (a) => a.uid !== localUid && a.team === 2 && !a.uid.startsWith('bot_')
    );
    if (remoteOpp && this.p2 && !pkt.bossRaid) {
      this.p2.position.x = THREE.MathUtils.lerp(this.p2.position.x, remoteOpp.x, 0.35);
      this.p2.position.z = THREE.MathUtils.lerp(this.p2.position.z, remoteOpp.z, 0.35);
      this.p2.facingYaw = remoteOpp.facingYaw;
    }
  }

  public clearOnlineMode(emit = true): void {
    this.onlineMode = null;
    this.bossRaidHud = null;
    this.treasureRushHud = null;
    this.arena?.syncBossTelegraphs(null);
    this.arena?.syncTreasureZones(null);
    this.syncArenaScaleForCurrentMode();
    if (emit) this.emitHud();
  }

  private syncArenaScaleForCurrentMode(): void {
    const scale =
      this.phase === 'title'
        ? 1.0
        : computeArenaScaleForMode(this.teamFormat, this.onlineMode);
    if (this.arena) {
      this.arena.setArenaScale(scale);
    }
    this.rapierWorld.setArenaRadius(getActiveArenaRadius());
    this.cameraRig?.setWideArenaMode(scale > 1.15);
  }

  public selectSquadMember(
    teamSlot: 1 | 2,
    roleIdx: 0 | 1 | 2,
    id: CharacterId
  ): void {
    this.sound.unlock();
    this.sound.playUiClick(teamSlot === 1 ? 1.0 : 1.15);
    if (teamSlot === 1) {
      this.p1SquadIds = assignSquadSlot(this.p1SquadIds, roleIdx, id);
      this.p1CharId = this.p1SquadIds[0];
    } else {
      this.p2SquadIds = assignSquadSlot(this.p2SquadIds, roleIdx, id);
      this.p2CharId = this.p2SquadIds[0];
    }
    this.showcaseFocus = teamSlot;
    this.rebuildFighters();
    void this.refreshStudioModelOverrides();
    const f = teamSlot === 1 ? this.p1 : this.p2;
    this.vfx.spawnShockwave(f.position, f.getFormAccentHex(), 0.8, 5.2, 0.35);
    this.emitHud();
  }

  public selectCharacter(slot: 1 | 2, id: CharacterId): void {
    this.selectSquadMember(slot, 0, id);
  }

  public setStage(stage: StageId): void {
    this.sound.unlock();
    this.sound.playUiClick(1.09);
    this.stage = stage;
    this.rapierWorld.resetStageBodies();
    if (this.arena) {
      this.arena.setStage(
        stage,
        this.scene,
        this.sunLight,
        this.hemiLight,
        this.rimLight
      );
      this.arena.spawnProps();
      this.arena.clearGroundCracks();
    }
    this.emitHud();
  }

  public setTeamFormat(fmt: TeamFormat): void {
    this.sound.unlock();
    this.sound.playUiClick(1.07);
    this.teamFormat = fmt;
    if (fmt === '1v1') {
      this.clearActiveAssists();
    }
    this.syncSquadVisibility();
    this.syncArenaScaleForCurrentMode();
    this.emitHud();
  }

  public setMode(mode: GameMode): void {
    this.sound.unlock();
    this.sound.playUiClick(1.05);
    this.mode = mode;
    this.emitHud();
  }

  public setDifficulty(diff: AIDifficulty): void {
    this.sound.unlock();
    this.sound.playUiClick(1.1);
    this.difficulty = diff;
    this.emitHud();
  }

  public setWeather(weather: WeatherId): void {
    this.sound.unlock();
    this.sound.playUiClick(1.08);
    this.weather = weather;
    this.weatherManualOverride = true;
    if (this.arena) {
      this.arena.applyWeather(
        weather,
        this.scene,
        this.sunLight,
        this.hemiLight,
        this.rimLight
      );
    }
    this.emitHud();
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.sound.unlock();
    this.sound.playUiClick(1.12);
    this.graphicsQuality = quality;
    if (!this.isSoftwareGl && this.renderer) {
      const dpr = window.devicePixelRatio || 1;
      const ratio =
        quality === 'high'
          ? Math.min(dpr, 1.35)
          : quality === 'medium'
            ? Math.min(dpr, 1.0)
            : 0.85;
      this.renderer.setPixelRatio(ratio);
      this.renderer.shadowMap.enabled = quality !== 'low';
      this.sunLight.castShadow = quality !== 'low';
      if (this.bloomEffect) {
        this.bloomEffect.intensity = quality === 'high' ? 0.30 : 0.18;
      }
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.renderer.setSize(w, h);
      this.composer?.setSize(w, h);
    }
    this.arena?.applyQuality(quality);
    this.emitHud();
  }

  public setTrainingDummyMode(mode: TrainingDummyMode): void {
    this.sound.unlock();
    this.sound.playUiClick(1.06);
    this.trainingDummyMode = mode;
    if (this.p2) this.p2.stopGuard();
    this.emitHud();
  }

  public setTrainingInfiniteCooldowns(enabled: boolean): void {
    this.sound.unlock();
    this.sound.playUiClick(1.04);
    this.trainingInfiniteCooldowns = enabled;
    if (enabled && this.p1) {
      this.p1.refillAll();
    }
    this.emitHud();
  }

  public toggleFreeCamera(): void {
    if (!this.cameraRig || !this.renderer) return;
    this.sound.unlock();
    this.sound.playUiClick(1.1);
    const next = !this.cameraRig.freeCameraEnabled;
    this.cameraRig.setFreeCamera(next, this.renderer.domElement);
    this.emitHud();
  }

  public setDummyFormTier(tier: number): void {
    if (!this.p2 || this.phase !== 'playing') return;
    this.sound.unlock();
    this.p2.tryTransform(tier, this.p1, true);
    this.emitHud();
  }

  /**
   * Training Lab 1-click scenario presets to test 3-Bar Rage, Crisis Awakening (<=35% HP),
   * Desperation Art (<=15% HP), and 20-Hit Combo Finisher immediately!
   */
  public applyTrainingPreset(
    preset:
      | 'max_rage'
      | 'awaken_35'
      | 'desperation_15'
      | 'combo_20'
      | 'area_change'
      | 'observation_test'
  ): void {
    if (!this.p1 || !this.p2 || this.phase !== 'playing') return;
    this.sound.unlock();
    this.sound.playUiClick(1.15);

    if (preset === 'max_rage') {
      this.p1.rage = MAX_RAGE;
      this.p1.haki = 100;
      this.vfx.spawnShockwave(this.p1.position, 0xfbbf24, 0.8, 5.2, 0.35);
      this.spawnFloatingText(this.p1.position, 'MAX 300 NỘ · 3 BARS!', '#fde047', 1.2);
    } else if (preset === 'awaken_35') {
      this.p1.isAwakened = false;
      this.p1.desperationReady = false;
      this.p1.desperationUsed = false;
      this.p1.hp = Math.round(this.p1.maxHp * 0.3);
      this.p1.trailHp = this.p1.hp;
      this.p1.rage = Math.max(this.p1.rage, 200);
      this.p1.checkAndTriggerHpThresholds();
      this.sound.setLowHpHeartbeat(false);
    } else if (preset === 'desperation_15') {
      this.p1.desperationReady = false;
      this.p1.desperationUsed = false;
      this.p1.hp = Math.round(this.p1.maxHp * 0.12);
      this.p1.trailHp = this.p1.hp;
      this.p1.checkAndTriggerHpThresholds();
      this.sound.setLowHpHeartbeat(true);
    } else if (preset === 'combo_20') {
      this.p1.comboHitCount = Math.max(20, this.p1.comboHitCount);
      this.p1.comboHitTimer = 4.5;
      this.p1.maxCombo = Math.max(this.p1.maxCombo, this.p1.comboHitCount);
      this.spawnFloatingText(
        this.p1.position,
        '20 HITS! · MỞ KẾT LIỄU [F]',
        '#facc15',
        1.22
      );
    } else if (preset === 'area_change') {
      this.areaChangeCooldown = 0;
      this.triggerAreaChange(this.p1, this.p2);
    } else if (preset === 'observation_test') {
      this.observationQte = null;
      this.cinematic = null;
      this.hakiClash.active = false;
      this.p1.activeAttack = null;
      this.p2.activeAttack = null;
      this.p1.state = 'idle';
      this.p2.state = 'idle';
      this.p1.stateTimer = 0;
      this.p2.stateTimer = 0;
      this.p1.invulnTimer = 0;
      this.p2.invulnTimer = 0;
      this.p1.position.set(-3.0, 0, 0);
      this.p2.position.set(3.0, 0, 0);
      this.p1.velocity.set(0, 0, 0);
      this.p2.velocity.set(0, 0, 0);
      this.p1.faceTarget(this.p2.position);
      this.p2.faceTarget(this.p1.position);
      this.p1.rig.root.position.copy(this.p1.position);
      this.p2.rig.root.position.copy(this.p2.position);
      this.p1.rig.root.rotation.y = this.p1.facingYaw;
      this.p2.rig.root.rotation.y = this.p2.facingYaw;
      this.p1.refillAll();
      this.p2.refillAll();
      this.p1.rage = MAX_RAGE;
      this.p2.rage = MAX_RAGE;
      this.p1.haki = 100;
      this.p2.haki = 100;
      this.p2.startSkill('O_ult', this.p1.position, true, true);
    }
    this.emitHud();
  }

  public observationQteCommit(): void {
    const qte = this.observationQte;
    if (!qte?.active || qte.phase !== 'prompt') return;
    const defender = qte.defenderSlot === 1 ? this.p1 : this.p2;
    if (!defender || defender.rage < 150) {
      this.observationQte = null;
      this.emitHud();
      return;
    }
    defender.rage = Math.max(0, defender.rage - 150);
    defender.haki = (defender.rage / MAX_RAGE) * 100;

    const pool = ['W', 'A', 'S', 'D'] as const;
    const seq: ('W' | 'A' | 'S' | 'D')[] = Array.from(
      { length: 4 },
      () => pool[Math.floor(Math.random() * pool.length)]
    );
    qte.phase = 'sequence';
    qte.stageDuration = 1.7;
    qte.stageTimeLeft = 1.7;
    qte.sequence = seq;
    qte.sequenceIndex = 0;
    this.sound.playHakiClash();
    this.emitHud();
  }

  private enterObservationDragPhase(): void {
    const qte = this.observationQte;
    if (!qte) return;
    qte.phase = 'drag';
    qte.stageDuration = 1.3;
    qte.stageTimeLeft = 1.3;
    qte.dragZoneStart = 0.45 + Math.random() * 0.33;
    qte.dragZoneEnd = qte.dragZoneStart + 0.16;
    qte.dragValue = 0;
    qte.holdingDragKey = false;
  }

  public observationQteDragStart(): void {
    const qte = this.observationQte;
    if (!qte?.active || qte.phase !== 'drag') return;
    this.sound.unlock();
  }

  public observationQteDragMove(v: number): void {
    const qte = this.observationQte;
    if (!qte?.active || qte.phase !== 'drag') return;
    qte.dragValue = THREE.MathUtils.clamp(v, 0, 1);
    this.emitHud();
  }

  public observationQteDragEnd(): void {
    const qte = this.observationQte;
    if (!qte?.active || qte.phase !== 'drag') return;
    qte.holdingDragKey = false;
    if (qte.dragValue >= qte.dragZoneStart && qte.dragValue <= qte.dragZoneEnd) {
      qte.phase = 'timing';
      qte.stageDuration = 1.1;
      qte.stageTimeLeft = 1.1;
      qte.timingRing = 1.0;
      qte.timingTargetMin = 0.3;
      qte.timingTargetMax = 0.42;
      this.sound.playUiClick(1.25);
      this.emitHud();
    } else {
      this.failObservationQte();
    }
  }

  public observationQteTimingTap(): void {
    const qte = this.observationQte;
    if (!qte?.active || qte.phase !== 'timing') return;
    if (
      qte.timingRing >= qte.timingTargetMin &&
      qte.timingRing <= qte.timingTargetMax
    ) {
      this.succeedObservationQte();
    } else {
      this.failObservationQte();
    }
  }

  private succeedObservationQte(): void {
    const qte = this.observationQte;
    if (!qte) return;
    const defender = qte.defenderSlot === 1 ? this.p1 : this.p2;
    const caster = qte.defenderSlot === 1 ? this.p2 : this.p1;
    qte.phase = 'success';
    qte.stageDuration = 0.7;
    qte.stageTimeLeft = 0.7;
    this.executeObservationDodge(defender, caster);
    this.emitHud();
  }

  private failObservationQte(): void {
    const qte = this.observationQte;
    if (!qte) return;
    qte.phase = 'fail';
    qte.stageDuration = 0.6;
    qte.stageTimeLeft = 0.6;
    this.showBanner('HAKI QUAN SÁT THẤT BẠI!', 'TUYỆT CHIÊU ĐỊCH ĐANG TỚI!', '#ef4444');
    this.sound.playUiClick(0.68);
    this.emitHud();
  }

  private executeObservationDodge(defender: Fighter, caster: Fighter): void {
    defender.invulnTimer = Math.max(defender.invulnTimer, 2.8);
    defender.activeAttack = null;
    defender.state = 'dash';
    defender.stateTimer = 0.25;

    const diff = defender.position.clone().sub(caster.position).setY(0);
    if (diff.lengthSq() < 0.01) diff.set(1, 0, 0);
    diff.normalize();
    const sideSign = Math.random() < 0.5 ? 1 : -1;
    const perpX = -diff.z * sideSign;
    const perpZ = diff.x * sideSign;

    const origin = defender.position.clone();
    const blinkYaw = Math.atan2(perpX, perpZ);
    this.vfx.spawnShockwave(origin, 0x22d3ee, 0.7, 5.5, 0.42);
    this.vfx.spawnSonicCone(
      origin.clone().add(new THREE.Vector3(0, 1.2, 0)),
      blinkYaw,
      0x22d3ee,
      1.6,
      18
    );
    this.vfx.spawnSoruVanishBurst(origin, 0x22d3ee);

    const actR = getActiveArenaRadius();
    defender.position.x = THREE.MathUtils.clamp(
      origin.x + perpX * 4.5,
      -actR + 2,
      actR - 2
    );
    defender.position.z = THREE.MathUtils.clamp(
      origin.z + perpZ * 4.5,
      -actR + 2,
      actR - 2
    );
    defender.velocity.set(0, 0, 0);
    defender.faceTarget(caster.position);
    defender.rig.root.position.copy(defender.position);
    defender.rig.root.rotation.y = defender.facingYaw;

    this.vfx.spawnShockwave(defender.position, 0x22d3ee, 0.9, 6.8, 0.48);
    this.vfx.spawnSoruVanishBurst(defender.position, 0x22d3ee);
    this.sound.playPerfectParry();
    this.slowMoTimer = 0.5;
    this.spawnFloatingText(defender.position, 'KENBUNSHOKU · NÉ!', '#22d3ee', 1.32);
    this.showBanner(
      'HAKI QUAN SÁT · NHÌN THẤU TƯƠNG LAI!',
      `${defender.spec.name.toUpperCase()} NÉ ĐÒN TỐI THƯỢNG`,
      '#22d3ee'
    );
  }

  private updateObservationQte(dt: number): void {
    const qte = this.observationQte;
    if (!qte?.active) return;

    qte.stageTimeLeft = Math.max(0, qte.stageTimeLeft - dt);

    if (qte.phase === 'drag' && qte.holdingDragKey) {
      qte.dragValue = Math.min(1, qte.dragValue + 1.1 * dt);
    } else if (qte.phase === 'timing') {
      qte.timingRing = Math.max(
        0,
        qte.stageTimeLeft / Math.max(0.01, qte.stageDuration)
      );
    }

    if (qte.stageTimeLeft <= 0) {
      if (qte.phase === 'prompt') {
        this.observationQte = null;
      } else if (
        qte.phase === 'sequence' ||
        qte.phase === 'drag' ||
        qte.phase === 'timing'
      ) {
        this.failObservationQte();
      } else {
        this.observationQte = null;
      }
    }
  }

  /**
   * Dedicated Jump Force Awakening Button (`[E]` for P1 / `NumpadEnter` for P2):
   * - At 50% Ready (`rage >= 150` or `haki >= 50`): steps up into Awakened Form!
   * - At 100% MAX AWAKENING (`rage >= 295` or `haki >= 98`): leaps straight to Apex Form (Gear 5 / King of Hell / Ifrit / Flame Dragon)!
   * - Plays `1.1s` dramatic slow-mo, `0.8s` I-frames, GSAP 150° low-angle orbit camera, Chromatic punch, and Rapier3D shockwave!
   */
  public triggerAwakenButton(teamSlot: 1 | 2): boolean {
    if (
      this.phase !== 'playing' ||
      this.hakiClash.active ||
      this.cinematic?.active ||
      this.roundTransitionTimer > 0
    ) {
      return false;
    }

    const fighter = teamSlot === 1 ? this.p1 : this.p2;
    const opp = teamSlot === 1 ? this.p2 : this.p1;
    const infHaki = this.mode === 'training' && this.trainingInfiniteCooldowns && teamSlot === 1;

    const res = resolveAwakenButtonTier(
      fighter.spec,
      fighter.formIndex,
      fighter.rage,
      fighter.haki,
      infHaki,
      fighter.maxUnlockedFormTier
    );

    if (!res.canAwaken) {
      if (fighter.formIndex >= fighter.spec.forms.length - 1) {
        this.spawnFloatingText(
          fighter.position,
          'ĐÃ ĐẠT DẠNG TỐI THƯỢNG! (GIỮ [E] HẠ CẤP)',
          '#fde047',
          0.95
        );
      } else {
        this.spawnFloatingText(
          fighter.position,
          'CẦN ≥ 50% THANH THỨC TỈNH [E]!',
          '#f59e0b',
          0.96
        );
      }
      return false;
    }

    if (res.isMaxAwakening && !infHaki) {
      fighter.haki = Math.max(fighter.haki, 100);
    }

    const ok = fighter.tryTransform(res.targetTier, opp, infHaki || res.isMaxAwakening);
    if (!ok) return false;

    fighter.invulnTimer = Math.max(fighter.invulnTimer, 0.85);
    this.slowMoTimer = Math.max(this.slowMoTimer, 0.52);
    this.triggerChromaticPunch(0.008, 0.28);
    this.cameraRig.triggerGsapAwakeningOrbit(fighter.position, fighter.facingYaw, 1.1);
    this.rapierWorld.spawnPhysicalDebrisBurst(
      fighter.position,
      10,
      0x94a3b8,
      fighter.getFormAccentHex(),
      14
    );
    this.rapierWorld.applyRadialShockwave(fighter.position, 14, 18);
    this.emitHud();
    return true;
  }

  /**
   * Jump Force 3v3 Mid-Combo Tag Switch (`[V]` or `[Q]`):
   * Shares Team HP% & 3-Bar Rage Gauge while preserving each squad member's own Transformation & Moveset!
   */
  public tryTagSwitch(teamSlot: 1 | 2, benchOrder: 1 | 2 = 1): boolean {
    if (
      this.teamFormat !== '3v3' ||
      this.phase !== 'playing' ||
      this.hakiClash.active ||
      this.cinematic?.active ||
      this.roundTransitionTimer > 0
    ) {
      return false;
    }

    const freeCd = this.mode === 'training' && this.trainingInfiniteCooldowns;
    const cd = teamSlot === 1 ? this.p1SwitchCd : this.p2SwitchCd;
    if (!freeCd && cd > 0.05) return false;

    const squad = teamSlot === 1 ? this.p1Squad : this.p2Squad;
    if (squad.length < 2) return false;

    const activeIdx = teamSlot === 1 ? this.p1ActiveIdx : this.p2ActiveIdx;
    const out = squad[activeIdx];
    const opp = teamSlot === 1 ? this.p2 : this.p1;
    if (!out || out.state === 'ko' || out.state === 'ultimate') return false;

    const benchIndices = [0, 1, 2].filter((idx) => idx !== activeIdx && idx < squad.length);
    const targetIdx = benchOrder === 2 && benchIndices[1] !== undefined ? benchIndices[1] : benchIndices[0];
    if (targetIdx === undefined) return false;

    const inc = squad[targetIdx];
    if (!inc) return false;

    // If the incoming partner is currently performing an Assist, recall the assist cleanly
    if (teamSlot === 1 && this.p1Assist?.fighter === inc) {
      this.p1Assist = null;
    } else if (teamSlot === 2 && this.p2Assist?.fighter === inc) {
      this.p2Assist = null;
    }

    // Transfer Shared Team HP% & Shared 3-Bar Rage / Awakening State
    const hpTransfer = computeSharedHpTransfer(out.hp, out.trailHp, out.maxHp, inc.maxHp);
    inc.hp = hpTransfer.hp;
    inc.trailHp = hpTransfer.trailHp;
    inc.rage = out.rage;
    inc.haki = out.haki;
    inc.isAwakened = out.isAwakened;
    inc.desperationReady = out.desperationReady;
    inc.desperationUsed = out.desperationUsed;
    inc.roundsWon = out.roundsWon;
    inc.totalDamageDealt = out.totalDamageDealt;
    inc.maxCombo = out.maxCombo;
    inc.comboHitCount = out.comboHitCount;
    inc.comboDamage = out.comboDamage;
    inc.comboHitTimer = Math.max(out.comboHitTimer, out.comboHitCount > 0 ? 2.4 : 0);

    // Portal burst on outgoing fighter
    this.vfx.spawnJumpForceTagBurst(out.position, out.getFormAccentHex());
    out.activeAttack = null;
    out.elasticLimbs?.cancelAll();
    out.stopGuard();
    out.rig.setLimbStretch('none', 1);
    out.velocity.set(0, 0, 0);
    out.state = 'idle';
    if (teamSlot === 1) {
      if (inc.spec.id === 'luffy' && inc.formIndex === 4) {
        this.sound.startGear5Drums();
      } else {
        this.sound.stopGear5Drums();
      }
    }

    // Warp incoming fighter onto opponent's flank for seamless mid-combo continuation!
    const distToOpp = out.position.distanceTo(opp.position);
    if (distToOpp < 12.5) {
      const flankDir = out.position.clone().sub(opp.position).setY(0);
      if (flankDir.lengthSq() < 0.01) flankDir.set(teamSlot === 1 ? -1 : 1, 0, 0);
      flankDir.normalize();
      const actR = getActiveArenaRadius();
      inc.position.set(
        THREE.MathUtils.clamp(opp.position.x + flankDir.x * 2.7, -actR + 2, actR - 2),
        Math.max(0, opp.position.y * 0.65),
        THREE.MathUtils.clamp(opp.position.z + flankDir.z * 2.7, -actR + 2, actR - 2)
      );
    } else {
      inc.position.copy(out.position);
      inc.position.y = Math.max(0, out.position.y);
    }

    inc.velocity.set(0, 0, 0);
    inc.activeAttack = null;
    inc.state = inc.position.y > 0.2 ? 'jump' : 'idle';
    inc.invulnTimer = 0.45;
    inc.stamina = Math.max(inc.stamina, inc.maxStamina * 0.65);
    inc.faceTarget(opp.position);
    inc.rig.applyFormVisual(inc.formIndex, inc.subMode);
    inc.syncScale();
    inc.rig.root.position.copy(inc.position);
    inc.rig.root.rotation.y = inc.facingYaw;

    if (teamSlot === 1) {
      this.p1ActiveIdx = targetIdx;
      this.p1 = inc;
      this.p1CharId = inc.spec.id;
      this.p1SwitchCd = freeCd ? 0.35 : TAG_SWITCH_COOLDOWN_SEC;
    } else {
      this.p2ActiveIdx = targetIdx;
      this.p2 = inc;
      this.p2CharId = inc.spec.id;
      this.p2SwitchCd = TAG_SWITCH_COOLDOWN_SEC;
    }

    this.syncSquadVisibility();
    void this.refreshStudioModelOverrides(teamSlot);
    this.vfx.spawnJumpForceTagBurst(inc.position, inc.getFormAccentHex());
    this.sound.playDash();
    this.cameraRig.addTrauma(0.32);

    // Immediately chain into a Soru Dash Strike toward the opponent!
    inc.startComboMove('soru_dash_strike', null, opp.position);
    this.spawnFloatingText(
      inc.position,
      `SWITCH! · ${inc.spec.name.toUpperCase()}`,
      '#38bdf8',
      1.18
    );
    this.emitHud();
    return true;
  }

  /**
   * Jump Force 3v3 Partner Assist (`[C]`):
   * Summons bench partner #1 in their remembered Form to unleash their signature Assist Skill alongside you!
   */
  public tryCallAssist(teamSlot: 1 | 2): boolean {
    if (
      this.teamFormat !== '3v3' ||
      this.phase !== 'playing' ||
      this.hakiClash.active ||
      this.cinematic?.active ||
      this.roundTransitionTimer > 0
    ) {
      return false;
    }

    const freeCd = this.mode === 'training' && this.trainingInfiniteCooldowns;
    if (teamSlot === 1) {
      if (this.p1Assist || (!freeCd && this.p1AssistCd > 0.05)) return false;
    } else {
      if (this.p2Assist || this.p2AssistCd > 0.05) return false;
    }

    const squad = teamSlot === 1 ? this.p1Squad : this.p2Squad;
    const activeIdx = teamSlot === 1 ? this.p1ActiveIdx : this.p2ActiveIdx;
    const partnerIdx = [0, 1, 2].find((idx) => idx !== activeIdx && idx < squad.length);
    if (partnerIdx === undefined) return false;

    const lead = teamSlot === 1 ? this.p1 : this.p2;
    const opp = teamSlot === 1 ? this.p2 : this.p1;
    const partner = squad[partnerIdx];
    if (!partner || lead.state === 'ko') return false;

    // Spawn partner slightly beside the active fighter facing the opponent
    const sideAngle = lead.facingYaw + (teamSlot === 1 ? 0.72 : -0.72);
    const actR = getActiveArenaRadius();
    const sx = THREE.MathUtils.clamp(
      lead.position.x + Math.sin(sideAngle) * 2.35,
      -actR + 2.2,
      actR - 2.2
    );
    const sz = THREE.MathUtils.clamp(
      lead.position.z + Math.cos(sideAngle) * 2.35,
      -actR + 2.2,
      actR - 2.2
    );

    partner.position.set(sx, 0, sz);
    partner.velocity.set(0, 0, 0);
    partner.activeAttack = null;
    partner.state = 'idle';
    partner.invulnTimer = 1.35;
    partner.isAwakened = lead.isAwakened;
    partner.faceTarget(opp.position);
    partner.rig.applyFormVisual(partner.formIndex, partner.subMode);
    partner.syncScale();
    partner.rig.root.position.copy(partner.position);
    partner.rig.root.rotation.y = partner.facingYaw;

    if (teamSlot === 1) {
      this.p1Assist = { fighter: partner, timer: 1.15 };
      this.p1AssistCd = freeCd ? 0.5 : PARTNER_ASSIST_COOLDOWN_SEC;
    } else {
      this.p2Assist = { fighter: partner, timer: 1.15 };
      this.p2AssistCd = PARTNER_ASSIST_COOLDOWN_SEC;
    }

    this.syncSquadVisibility();
    partner.startSkill('W_U', opp.position, true, true);
    this.vfx.spawnJumpForceTagBurst(partner.position, partner.getFormAccentHex());
    this.sound.playDash();
    this.spawnFloatingText(
      partner.position,
      `ASSIST! · ${partner.spec.name.toUpperCase()}`,
      '#fbbf24',
      1.12
    );
    this.emitHud();
    return true;
  }

  /**
   * Jump Force High-Speed Aerial Chase [G] (or [Shift] while opponent is Launched):
   * Warps straight to an airborne/launched opponent for mid-air follow-up combos!
   */
  public tryHighSpeedChase(teamSlot: 1 | 2): boolean {
    if (
      this.phase !== 'playing' ||
      this.hakiClash.active ||
      this.cinematic?.active ||
      this.roundTransitionTimer > 0
    ) {
      return false;
    }

    const fighter = teamSlot === 1 ? this.p1 : this.p2;
    const opp = teamSlot === 1 ? this.p2 : this.p1;
    const oppChaseable =
      opp.state === 'launched' ||
      (!opp.isGrounded && opp.position.y > 1.75 && opp.state === 'hitstun');
    if (!oppChaseable) return false;
    if (
      fighter.state === 'ko' ||
      fighter.state === 'hitstun' ||
      fighter.state === 'launched' ||
      fighter.state === 'ultimate'
    ) {
      return false;
    }

    const freeStam = this.mode === 'training' && this.trainingInfiniteCooldowns && teamSlot === 1;
    if (!freeStam && fighter.stamina < 18) return false;
    if (!freeStam) fighter.stamina = Math.max(0, fighter.stamina - 18);

    this.vfx.spawnJumpForceTagBurst(fighter.position, 0x38bdf8);

    const approach = fighter.position.clone().sub(opp.position).setY(0);
    if (approach.lengthSq() < 0.01) approach.set(teamSlot === 1 ? -1 : 1, 0, 0);
    approach.normalize();

    fighter.activeAttack = null;
    fighter.elasticLimbs?.cancelAll();
    const actR = getActiveArenaRadius();
    fighter.position.set(
      THREE.MathUtils.clamp(opp.position.x + approach.x * 1.75, -actR + 1.5, actR - 1.5),
      Math.max(0.8, opp.position.y),
      THREE.MathUtils.clamp(opp.position.z + approach.z * 1.75, -actR + 1.5, actR - 1.5)
    );
    fighter.velocity.set(0, Math.max(2.6, opp.velocity.y * 0.45), 0);
    fighter.state = 'jump';
    fighter.comboChain = [];
    fighter.invulnTimer = 0.25;
    fighter.faceTarget(opp.position);

    this.vfx.spawnSonicCone(
      fighter.position.clone().add(new THREE.Vector3(0, 1.3, 0)),
      fighter.facingYaw,
      0x38bdf8,
      1.6,
      20
    );
    this.sound.playDash();
    this.cameraRig.addTrauma(0.28);
    this.spawnFloatingText(fighter.position, 'HIGH-SPEED CHASE!', '#38bdf8', 1.14);
    this.emitHud();
    return true;
  }

  /**
   * Jump Force Signature Wall-Break Stage Transition ("AREA CHANGE!"):
   * Shatters the arena barrier and blasts both fighters into the next 3D Crossover World!
   */
  public triggerAreaChange(attacker: Fighter, defender: Fighter): void {
    const nextStage = getNextStageForAreaChange(this.stage);
    this.areaChangeCooldown = AREA_CHANGE_COOLDOWN_SEC;

    this.vfx.spawnAreaChangeShatter(
      defender.position.clone(),
      attacker.facingYaw,
      attacker.getFormAccentHex()
    );
    this.clearActiveAssists();
    this.projectiles.clearAll();
    this.rapierWorld.resetStageBodies();

    this.stage = nextStage;
    this.arena.setStage(
      nextStage,
      this.scene,
      this.sunLight,
      this.hemiLight,
      this.rimLight
    );
    this.arena.spawnProps();
    this.arena.clearGroundCracks();

    // Reposition fighters crashing dramatically into the new stage center
    attacker.activeAttack = null;
    attacker.elasticLimbs?.cancelAll();
    attacker.position.set(-5.4, 0, 0);
    attacker.velocity.set(0, 0, 0);
    attacker.facingYaw = Math.PI / 2;
    attacker.state = 'idle';

    defender.activeAttack = null;
    defender.elasticLimbs?.cancelAll();
    defender.position.set(4.8, 2.4, 0);
    defender.velocity.set(3.5, 5.2, 0);
    defender.facingYaw = -Math.PI / 2;
    defender.state = 'knockdown';
    defender.stateTimer = 0.68;

    if (this.mode !== 'training' && defender.hp > 1) {
      const crashDmg = Math.min(defender.hp - 1, AREA_CHANGE_CRASH_DAMAGE);
      defender.hp -= crashDmg;
      attacker.totalDamageDealt += crashDmg;
      defender.checkAndTriggerHpThresholds();
    }

    this.arena.spawnGroundCrack(new THREE.Vector3(4.8, 0, 0), 5.4, 0x38bdf8);
    this.rapierWorld.spawnPhysicalDebrisBurst(
      new THREE.Vector3(4.8, 0.8, 0),
      14,
      0xbae6fd,
      0x38bdf8,
      16
    );
    this.vfx.spawnAreaChangeShatter(new THREE.Vector3(4.8, 0.5, 0), attacker.facingYaw, 0x38bdf8);
    this.sound.playFinisherBoom();
    this.impactFrameMode = 'invert';
    this.impactFrameTimer = 0.1;
    this.triggerChromaticPunch(0.0085, 0.3);
    this.slowMoTimer = 0.48;
    this.cameraRig.addTrauma(0.95);
    this.cameraRig.triggerRoundIntroVista();

    const stageTitle = STAGE_LABELS[nextStage].toUpperCase();
    this.showBanner('AREA CHANGE!', `ĐÁNH VĂNG XUYÊN TƯỜNG → ${stageTitle}`, '#38bdf8');
    this.spawnFloatingText(
      defender.position,
      'AREA CHANGE!',
      '#38bdf8',
      1.36,
      this.mode !== 'training' ? `-${AREA_CHANGE_CRASH_DAMAGE} STAGE CRASH` : stageTitle
    );
  }

  public skipCinematicUltimate(): void {
    if (!this.cinematic?.active) return;
    this.cinematic = null;
    this.cameraRig.skipUltimateSequence();
    this.emitHud();
  }

  public resetTrainingState(): void {
    if (!this.p1 || !this.p2) return;
    this.sound.unlock();
    this.sound.playUiClick(1.0);
    this.projectiles.clearAll();
    this.rapierWorld.resetStageBodies();
    this.arena.spawnProps();
    this.arena.clearGroundCracks();
    this.cinematic = null;
    this.observationQte = null;
    this.impactBurst = null;
    this.sound.setLowHpHeartbeat(false);
    this.sound.setAwakenedTempo(false);

    this.clearActiveAssists();
    this.p1SwitchCd = 0;
    this.p2SwitchCd = 0;
    this.p1AssistCd = 0;
    this.p2AssistCd = 0;
    this.areaChangeCooldown = 0;

    const p1FormKeep = this.p1.formIndex;
    const p1SubKeep = this.p1.subMode;
    const p2FormKeep = this.p2.formIndex;

    this.p1.resetForRound(-5.0, Math.PI / 2, true);
    this.p2.resetForRound(5.0, -Math.PI / 2, true);

    if (p1FormKeep > 0) {
      this.p1.formIndex = p1FormKeep;
      this.p1.subMode = p1SubKeep;
      this.p1.rig.applyFormVisual(p1FormKeep, p1SubKeep);
      this.p1.syncScale();
    }
    if (p2FormKeep > 0) {
      this.p2.formIndex = p2FormKeep;
      this.p2.rig.applyFormVisual(p2FormKeep, this.p2.subMode);
      this.p2.syncScale();
    }
    for (const f of this.p1Squad) f.refillAll();
    for (const f of this.p2Squad) f.refillAll();
    this.cameraRig.resetToArena();
    this.showBanner('TRAINING RESET', 'AWAKEN [E] · ASSIST [C] · SWITCH [V]', '#38bdf8');
    this.emitHud();
  }

  public playUiSound(pitch = 1.05): void {
    this.sound.unlock();
    this.sound.playUiClick(pitch);
  }

  public applySettings(s: GameSettings): void {
    this.keyRemapper.updateBindings(s.bindings);
    this.sound.setVolumes(s.audio);
    this.sound.setMuted(s.audio.muted);
    if (this.renderer) {
      this.renderer.toneMappingExposure = s.graphics.brightness;
    }
    this.cameraRig?.setTraumaScale(s.graphics.cameraShake);
    this.screenFlashesEnabled = s.graphics.screenFlashes;
    if (!this.screenFlashesEnabled) {
      this.impactFrameMode = 'none';
      this.impactFrameTimer = 0;
    }
    this.damageNumbersEnabled = s.gameplay.damageNumbers;
    this.kenbunshokuPromptEnabled = s.gameplay.kenbunshokuPrompt;
    if (s.graphics.quality !== this.graphicsQuality) {
      this.setGraphicsQuality(s.graphics.quality);
    }
    if (this.bloomEffect) {
      this.bloomEffect.intensity = s.graphics.bloom;
    }
    this.emitHud();
  }

  public toggleMute(): void {
    const nextMuted = !this.sound.muted;
    this.sound.setMuted(nextMuted);
    updateSettings({ audio: { muted: nextMuted } });
    this.emitHud();
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    document.body.dataset.state = phase;
    if (phase === 'paused' || phase === 'title' || phase === 'gameover') {
      this.sound.stopGear5Drums();
      this.sound.setLowHpHeartbeat(false);
      this.heldKeys.clear();
    }
    if (phase === 'gameover' && !this.matchSettledEmitted && this.p1) {
      this.matchSettledEmitted = true;
      const durationSec = Math.max(
        4,
        Math.round((performance.now() - this.matchStartedAtMs) / 1000)
      );
      this.onMatchCompleted?.({
        winnerSlot: this.winnerSlot ?? 1,
        p1Damage: Math.round(this.p1.totalDamageDealt),
        p1MaxCombo: this.p1.maxCombo,
        durationSec,
        onlineMode: this.onlineMode,
      });
    }
    if (phase === 'title' && this.p1 && this.p2) {
      this.clearOnlineMode(false);
      this.clearActiveAssists();
      this.cinematic = null;
      this.observationQte = null;
      this.cameraRig.resetToArena();
      this.p1ActiveIdx = 0;
      this.p2ActiveIdx = 0;
      this.p1 = this.p1Squad[0] ?? this.p1;
      this.p2 = this.p2Squad[0] ?? this.p2;
      this.p1.resetForRound(-2.35, 0.36, this.mode === 'training');
      this.p1.position.z = 2.2;
      this.p1.rig.root.position.copy(this.p1.position);
      this.p2.resetForRound(2.45, -0.4, this.mode === 'training');
      this.p2.position.z = 1.0;
      this.p2.rig.root.position.copy(this.p2.position);
      this.syncSquadVisibility();
    }
    this.emitHud();
  }

  public startMatch(): void {
    this.sound.unlock();
    this.sound.playHakiClash();
    this.matchStartedAtMs = performance.now();
    this.matchSettledEmitted = false;
    this.heldKeys.clear();
    this.p1Buffer.clear();
    this.p2Buffer.clear();
    this.inputHistory = [];
    this.floatingTexts = [];
    this.cinematic = null;
    this.observationQte = null;
    this.impactBurst = null;
    this.clearActiveAssists();
    this.projectiles.clearAll();
    this.arena.spawnProps();
    this.arena.clearGroundCracks();
    this.roundNumber = 1;
    this.winnerSlot = null;
    this.p1ActiveIdx = 0;
    this.p2ActiveIdx = 0;
    this.p1 = this.p1Squad[0] ?? this.p1;
    this.p2 = this.p2Squad[0] ?? this.p2;
    for (const f of this.p1Squad) {
      f.roundsWon = 0;
      f.totalDamageDealt = 0;
      f.maxCombo = 0;
      f.peakFormIndex = 0;
    }
    for (const f of this.p2Squad) {
      f.roundsWon = 0;
      f.totalDamageDealt = 0;
      f.maxCombo = 0;
      f.peakFormIndex = 0;
    }
    this.syncSquadVisibility();
    this.setPhase('playing');
    this.syncArenaScaleForCurrentMode();
    this.startRound();
    this.cameraRig.resetToArena();
    this.cameraRig.triggerRoundIntroVista();
    this.emitHud();
  }

  private startRound(): void {
    this.roundTimer = this.mode === 'training' ? 999 : 99;
    this.roundTransitionTimer = 0;
    this.hakiClash.active = false;
    this.cinematic = null;
    this.observationQte = null;
    this.impactBurst = null;
    this.clearActiveAssists();
    this.p1SwitchCd = 0;
    this.p2SwitchCd = 0;
    this.p1AssistCd = 0;
    this.p2AssistCd = 0;
    this.areaChangeCooldown = 0;
    this.projectiles.clearAll();
    this.rapierWorld.resetStageBodies();
    this.arena.spawnProps();
    this.arena.clearGroundCracks();
    this.sound.stopGear5Drums();
    this.sound.setLowHpHeartbeat(false);
    this.sound.setAwakenedTempo(false);
    this.ai.reset();

    if (!this.weatherManualOverride && this.mode !== 'training') {
      this.weather = getWeatherForRound(this.roundNumber);
      this.arena.applyWeather(
        this.weather,
        this.scene,
        this.sunLight,
        this.hemiLight,
        this.rimLight
      );
    }

    const isTraining = this.mode === 'training';
    const isWideMatch = computeArenaScaleForMode(this.teamFormat, this.onlineMode) > 1.15;
    const spawnOffset = isWideMatch && !isTraining ? 8.4 : 5.2;
    for (const f of this.p1Squad) f.resetForRound(-spawnOffset, Math.PI / 2, isTraining);
    for (const f of this.p2Squad) f.resetForRound(spawnOffset, -Math.PI / 2, isTraining);
    this.syncSquadVisibility();
    this.cameraRig.triggerRoundIntroVista();

    this.showBanner(
      isTraining ? 'TRAINING LAB' : `ROUND ${this.roundNumber}`,
      isTraining
        ? 'THỨC TỈNH [E] · ASSIST [C] · ĐỔI NGƯỜI [V] · AREA CHANGE'
        : `FIGHT! · ${STAGE_LABELS[this.stage].toUpperCase()}`,
      '#f59e0b'
    );
  }

  public triggerP1TransformFromUI(tier: number): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.p1.tryTransform(tier, this.p2, this.mode === 'training');
    this.emitHud();
  }

  public triggerP1SubModeFromUI(): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    this.p1.tryToggleGear4SubMode();
    this.emitHud();
  }

  public triggerP1SkillFromUI(slot: SkillSlot): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    const isTraining = this.mode === 'training';
    this.p1.startSkill(
      slot,
      this.p2.position,
      isTraining && this.trainingInfiniteCooldowns,
      isTraining && this.trainingInfiniteCooldowns
    );
    this.emitHud();
  }

  public triggerP1ConditionalFromUI(id: ConditionalSkillId): void {
    if (this.phase !== 'playing') return;
    this.sound.unlock();
    const isTraining = this.mode === 'training';
    this.p1.startConditionalSkill(
      id,
      this.p2.position,
      isTraining && this.trainingInfiniteCooldowns
    );
    this.emitHud();
  }

  public triggerP1CustomSkillFromUI(skillId: string): void {
    if (this.phase !== 'playing' || !this.p1 || !this.p2) return;
    this.sound.unlock();
    const isTraining = this.mode === 'training';
    const free = isTraining && this.trainingInfiniteCooldowns;
    this.p1.startCustomSkill(skillId, this.p2.position, free, free);
    this.emitHud();
  }

  private showBanner(title: string, subtitle: string, accent: string): void {
    this.banner = {
      id: this.nextBannerId++,
      title,
      subtitle,
      accent,
    };
    this.bannerTimer = 1.45;
  }

  private spawnFloatingText(
    worldPos: THREE.Vector3,
    text: string,
    color: string,
    scale = 1,
    subtext?: string
  ): void {
    if (!this.damageNumbersEnabled) return;
    _projVec.copy(worldPos);
    _projVec.y += 2.8;
    _projVec.project(this.cameraRig.camera);
    if (_projVec.z < -1 || _projVec.z > 1) return;

    const screenX = ((_projVec.x + 1) / 2) * 100;
    const screenY = ((1 - _projVec.y) / 2) * 100;
    this.floatingTexts.push({
      id: this.nextTextId++,
      text,
      subtext,
      screenX: THREE.MathUtils.clamp(screenX, 12, 88),
      screenY: THREE.MathUtils.clamp(screenY, 16, 78),
      color,
      scale,
      createdAt: performance.now(),
    });
    if (this.floatingTexts.length > 10) {
      this.floatingTexts.shift();
    }
  }

  private spawnRadialImpactBurst(
    worldPos: THREE.Vector3,
    accent: string,
    durationSec = 0.065
  ): void {
    _projVec.copy(worldPos);
    _projVec.project(this.cameraRig.camera);
    if (_projVec.z < -1 || _projVec.z > 1) return;
    const screenX = THREE.MathUtils.clamp(((_projVec.x + 1) / 2) * 100, 12, 88);
    const screenY = THREE.MathUtils.clamp(((1 - _projVec.y) / 2) * 100, 16, 80);
    this.impactBurst = {
      active: true,
      screenX,
      screenY,
      accent,
    };
    this.impactBurstTimer = durationSec;
  }

  private attachEvents(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.resizeObserver = new ResizeObserver(() => {
      if (this.disposed) return;
      const w = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
      const h = Math.max(1, this.container.clientHeight || window.innerHeight || 720);
      this.cameraRig.resize(w / h);
      if (this.inspectionStudio) {
        this.cameraRig.setInspectionViewOffset(true, w, h);
      }
      this.renderer.setSize(w, h);
      this.composer?.setSize(w, h);
      this.renderScene(0.016);
    });
    this.resizeObserver.observe(this.container);
  }

  private handleWindowBlur = (): void => {
    this.heldKeys.clear();
  };

  private handleVisibilityChange = (): void => {
    if (document.hidden) {
      this.heldKeys.clear();
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (isKeyCaptureActive()) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (e.repeat) return;
    this.sound.unlock();

    // Unlimited Custom-Bound Skills on ANY non-conflicting keyboard key for P1 during active combat!
    if (
      this.phase === 'playing' &&
      !this.observationQte?.active &&
      !this.hakiClash.active &&
      this.p1 &&
      this.p2 &&
      this.p1.equippedCustomSkills.length > 0
    ) {
      const customMatch = this.p1.equippedCustomSkills.find((b) => b.keyCode === e.code);
      if (customMatch) {
        e.preventDefault();
        const isTraining = this.mode === 'training';
        const free = isTraining && this.trainingInfiniteCooldowns;
        this.p1.startCustomSkill(customMatch.skillId, this.p2.position, free, free);
        this.emitHud();
        return;
      }
    }

    const code = this.keyRemapper.toCanonical(e.code);
    if (!code) return;

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (code === 'F9') {
      e.preventDefault();
      this.toggleVideoRecording();
      return;
    }

    if (this.phase === 'title') {
      if (e.code === 'Enter' || code === 'Space') {
        e.preventDefault();
        this.startMatch();
      }
      return;
    }

    // Pause bound to Escape / Backquote so KeyP triggers "ĐƯỜNG CÙNG" Desperation Art!
    if (code === 'Escape' || code === 'Backquote') {
      if (this.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
      }
      return;
    }

    if (this.phase !== 'playing') return;

    // Kenbunshoku Observation Haki QTE intercepts all combat inputs while active
    if (this.observationQte?.active) {
      const qte = this.observationQte;
      const isP1Def = qte.defenderSlot === 1;
      if (qte.phase === 'prompt') {
        if ((isP1Def && code === 'KeyX') || (!isP1Def && code === 'Numpad7')) {
          e.preventDefault();
          this.observationQteCommit();
        }
      } else if (qte.phase === 'sequence') {
        let mapped: 'W' | 'A' | 'S' | 'D' | null = null;
        if (isP1Def) {
          if (code === 'KeyW') mapped = 'W';
          else if (code === 'KeyA') mapped = 'A';
          else if (code === 'KeyS') mapped = 'S';
          else if (code === 'KeyD') mapped = 'D';
        } else {
          if (code === 'ArrowUp') mapped = 'W';
          else if (code === 'ArrowLeft') mapped = 'A';
          else if (code === 'ArrowDown') mapped = 'S';
          else if (code === 'ArrowRight') mapped = 'D';
        }
        if (mapped) {
          e.preventDefault();
          if (mapped === qte.sequence[qte.sequenceIndex]) {
            qte.sequenceIndex += 1;
            this.sound.playUiClick(1.1 + qte.sequenceIndex * 0.12);
            if (qte.sequenceIndex >= qte.sequence.length) {
              this.enterObservationDragPhase();
            }
            this.emitHud();
          } else {
            this.failObservationQte();
          }
        }
      } else if (qte.phase === 'drag') {
        if ((isP1Def && code === 'Space') || (!isP1Def && code === 'Numpad8')) {
          e.preventDefault();
          qte.holdingDragKey = true;
        }
      } else if (qte.phase === 'timing') {
        if ((isP1Def && code === 'KeyJ') || (!isP1Def && code === 'Numpad9')) {
          e.preventDefault();
          this.observationQteTimingTap();
        }
      }
      return;
    }

    // Allow skipping Ultimate Cinematic camera sequence in Training Mode via Space!
    if (code === 'Space' && this.mode === 'training' && this.cinematic?.active) {
      e.preventDefault();
      this.skipCinematicUltimate();
      return;
    }

    if (this.mode === 'training') {
      if (code === 'Backspace') {
        e.preventDefault();
        this.resetTrainingState();
        return;
      }
      if (code === 'KeyB') {
        this.toggleFreeCamera();
        return;
      }
    }

    this.heldKeys.add(code);
    const nowMs = performance.now();

    if (this.hakiClash.active) {
      if (code === 'KeyJ') {
        this.hakiClash.p1Score += 1;
        this.sound.playPunchLight();
        this.cameraRig.addTrauma(0.15);
      }
      if (code === 'Numpad1' && this.mode === '2p_local') {
        this.hakiClash.p2Score += 1;
        this.sound.playPunchLight();
        this.cameraRig.addTrauma(0.15);
      }
      return;
    }

    // --- P1 INPUT HANDLING ---
    const p1Fwd = this.heldKeys.has('KeyW');
    const p1Back = this.heldKeys.has('KeyS');

    if (code.startsWith('Digit')) {
      const num = parseInt(code.replace('Digit', ''), 10);
      if (num >= 1 && num <= 5) {
        this.p1.tryTransform(num - 1, this.p2, this.mode === 'training');
        this.emitHud();
        return;
      }
    }
    if (code === 'KeyT') {
      if (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight')) {
        this.p1.tryTransform(0, this.p2, this.mode === 'training');
      } else {
        const nextTier = Math.min(this.p1.spec.forms.length - 1, this.p1.formIndex + 1);
        this.p1.tryTransform(nextTier, this.p2, this.mode === 'training');
      }
      this.emitHud();
      return;
    }
    if (code === 'KeyR') {
      this.p1.tryToggleGear4SubMode();
      this.emitHud();
      return;
    }

    // Simultaneous U + I => Conqueror's Haki Burst!
    if (
      (code === 'KeyU' && this.heldKeys.has('KeyI')) ||
      (code === 'KeyI' && this.heldKeys.has('KeyU'))
    ) {
      this.p1.tryConquerorBurst(this.p2);
      return;
    }

    // K + J => Guard Counter!
    if (code === 'KeyJ' && this.heldKeys.has('KeyK')) {
      if (this.p1.stamina >= 20) {
        this.p1.stamina -= 20;
        this.p1.stopGuard();
        this.p1.startComboMove('guard_counter', null, this.p2.position);
      }
      return;
    }

    // Jump Force Dedicated Awakening [E] (Hold 0.6s to De-Transform to Base), Assist [C], Tag Switch [V]/[Q], High-Speed Chase [G]
    if (code === 'KeyE') {
      this.p1AwakenHold = 0.001;
      this.p1AwakenDeTransformed = false;
      if (this.p1.formIndex === 0) {
        // Immediate Awakening from Base!
        this.triggerAwakenButton(1);
        this.p1AwakenHold = 0;
      }
      return;
    }
    if (code === 'KeyC') {
      this.tryCallAssist(1);
      return;
    }
    if (code === 'KeyV' || code === 'KeyQ') {
      this.tryTagSwitch(1, this.heldKeys.has('ShiftLeft') ? 2 : 1);
      return;
    }
    if (code === 'KeyG') {
      this.tryHighSpeedChase(1);
      return;
    }

    if (code === 'Space') {
      e.preventDefault();
      this.p1Buffer.push({
        action: 'jump',
        timestampMs: nowMs,
        forwardHeld: p1Fwd,
        backHeld: p1Back,
        airborne: !this.p1.isGrounded,
      });
    } else if (code === 'ShiftLeft') {
      // If opponent is airborne/launched, Shift automatically triggers Jump Force High-Speed Aerial Chase!
      if (this.tryHighSpeedChase(1)) {
        return;
      }
      this.p1Buffer.push({
        action: 'dash',
        timestampMs: nowMs,
        forwardHeld: p1Fwd,
        backHeld: p1Back,
        airborne: !this.p1.isGrounded,
      });
    } else if (code === 'KeyJ') {
      this.p1Buffer.push({
        action: 'light',
        timestampMs: nowMs,
        forwardHeld: p1Fwd,
        backHeld: p1Back,
        airborne: !this.p1.isGrounded,
      });
    } else if (code === 'KeyL') {
      this.p1HeavyHold = 0.001;
      this.p1Buffer.push({
        action: 'heavy',
        timestampMs: nowMs,
        forwardHeld: p1Fwd,
        backHeld: p1Back,
        airborne: !this.p1.isGrounded,
      });
    } else if (code === 'KeyU') {
      this.p1Buffer.push({
        action: 'skill1',
        timestampMs: nowMs,
        forwardHeld: p1Fwd,
        backHeld: p1Back,
        airborne: !this.p1.isGrounded,
      });
    } else if (code === 'KeyI') {
      this.p1Buffer.push({
        action: 'skill2',
        timestampMs: nowMs,
        forwardHeld: p1Fwd,
        backHeld: p1Back,
        airborne: !this.p1.isGrounded,
      });
    } else if (code === 'KeyO') {
      this.p1Buffer.push({
        action: 'ult',
        timestampMs: nowMs,
        forwardHeld: p1Fwd,
        backHeld: p1Back,
        airborne: !this.p1.isGrounded,
      });
    } else if (code === 'KeyY') {
      this.p1Buffer.push({
        action: 'awakened_super',
        timestampMs: nowMs,
        forwardHeld: p1Fwd,
        backHeld: p1Back,
        airborne: !this.p1.isGrounded,
      });
    } else if (code === 'KeyP') {
      this.p1Buffer.push({
        action: 'desperation',
        timestampMs: nowMs,
        forwardHeld: p1Fwd,
        backHeld: p1Back,
        airborne: !this.p1.isGrounded,
      });
    } else if (code === 'KeyF') {
      this.p1Buffer.push({
        action: 'combo_finisher',
        timestampMs: nowMs,
        forwardHeld: p1Fwd,
        backHeld: p1Back,
        airborne: !this.p1.isGrounded,
      });
    } else if (code === 'KeyK') {
      this.p1.startGuard(nowMs);
    }

    // --- P2 LOCAL INPUT HANDLING ---
    if (this.mode === '2p_local') {
      const p2Fwd = this.heldKeys.has('ArrowUp');
      const p2Back = this.heldKeys.has('ArrowDown');
      const p2Direct = ['Numpad7', 'Numpad8', 'Numpad9', 'NumpadDivide', 'NumpadMultiply'];
      const directIdx = p2Direct.indexOf(code);
      if (directIdx !== -1) {
        this.p2.tryTransform(directIdx, this.p1, false);
        return;
      }
      if (code === 'NumpadAdd') {
        const nextTier = Math.min(this.p2.spec.forms.length - 1, this.p2.formIndex + 1);
        this.p2.tryTransform(nextTier, this.p1, false);
        return;
      }
      if (code === 'NumpadSubtract') {
        this.p2.tryToggleGear4SubMode();
        return;
      }
      if (code === 'NumpadEnter') {
        this.triggerAwakenButton(2);
        return;
      }
      if (code === 'Slash') {
        this.tryCallAssist(2);
        return;
      }
      if (code === 'Backslash') {
        this.tryTagSwitch(2, 1);
        return;
      }
      if (code === 'ControlRight') {
        this.tryHighSpeedChase(2);
        return;
      }
      if (code === 'Numpad0') {
        this.p2Buffer.push({
          action: 'jump',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'ShiftRight') {
        this.p2Buffer.push({
          action: 'dash',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'Numpad1') {
        this.p2Buffer.push({
          action: 'light',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'Numpad3') {
        this.p2HeavyHold = 0.001;
        this.p2Buffer.push({
          action: 'heavy',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'Numpad4') {
        this.p2Buffer.push({
          action: 'skill1',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'Numpad5') {
        this.p2Buffer.push({
          action: 'skill2',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'Numpad6') {
        this.p2Buffer.push({
          action: 'ult',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'BracketLeft') {
        this.p2Buffer.push({
          action: 'awakened_super',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'BracketRight') {
        this.p2Buffer.push({
          action: 'desperation',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'NumpadDecimal') {
        this.p2Buffer.push({
          action: 'combo_finisher',
          timestampMs: nowMs,
          forwardHeld: p2Fwd,
          backHeld: p2Back,
          airborne: !this.p2.isGrounded,
        });
      } else if (code === 'Numpad2') {
        this.p2.startGuard(nowMs);
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = this.keyRemapper.toCanonical(e.code);
    if (!code) return;
    this.heldKeys.delete(code);
    if (isKeyCaptureActive()) return;
    if (this.observationQte?.active) {
      if (this.observationQte.phase === 'drag') {
        const isP1Def = this.observationQte.defenderSlot === 1;
        if ((isP1Def && code === 'Space') || (!isP1Def && code === 'Numpad8')) {
          this.observationQteDragEnd();
        }
      }
      return;
    }
    if (code === 'KeyE') {
      if (
        this.p1AwakenHold > 0 &&
        this.p1AwakenHold < 0.58 &&
        !this.p1AwakenDeTransformed &&
        this.phase === 'playing'
      ) {
        this.triggerAwakenButton(1);
      }
      this.p1AwakenHold = 0;
      this.p1AwakenDeTransformed = false;
    }
    if (code === 'KeyK') {
      this.p1.stopGuard();
    }
    if (code === 'KeyL') {
      if (this.p1HeavyHold >= 0.45 && this.phase === 'playing') {
        this.p1.startComboMove('haki_charged_unblockable', null, this.p2.position);
      }
      this.p1HeavyHold = 0;
    }
    if (this.mode === '2p_local') {
      if (code === 'Numpad2') this.p2.stopGuard();
      if (code === 'Numpad3') {
        if (this.p2HeavyHold >= 0.45 && this.phase === 'playing') {
          this.p2.startComboMove('haki_charged_unblockable', null, this.p1.position);
        }
        this.p2HeavyHold = 0;
      }
    }
  };

  private processPlayerBuffer(
    fighter: Fighter,
    opponent: Fighter,
    buffer: InputBufferQueue,
    moveVec: THREE.Vector3,
    nowMs: number
  ): void {
    const entry = buffer.consume(nowMs);
    if (!entry) return;

    const isTraining = this.mode === 'training';
    const infCd = isTraining && this.trainingInfiniteCooldowns;

    if (entry.action === 'jump') {
      fighter.tryJump();
    } else if (entry.action === 'dash') {
      fighter.tryDash(moveVec, opponent.position);
    } else if (entry.action === 'light') {
      const moveId = resolveNextComboMove(
        fighter.comboChain,
        'J',
        !fighter.isGrounded,
        fighter.state === 'dash',
        entry.forwardHeld,
        entry.backHeld,
        fighter.equippedComboTechs
      );
      fighter.startComboMove(moveId, 'J', opponent.position);
    } else if (entry.action === 'heavy') {
      const moveId = resolveNextComboMove(
        fighter.comboChain,
        'L',
        !fighter.isGrounded,
        false,
        entry.forwardHeld,
        entry.backHeld,
        fighter.equippedComboTechs
      );
      fighter.startComboMove(moveId, 'L', opponent.position);
    } else if (
      entry.action === 'skill1' ||
      entry.action === 'skill2' ||
      entry.action === 'ult'
    ) {
      if (
        (entry.action === 'skill1' || entry.action === 'skill2') &&
        !entry.forwardHeld &&
        !entry.backHeld
      ) {
        const comboCancelMove = resolveComboCancelSkill(
          fighter.comboChain,
          entry.action,
          fighter.equippedComboTechs
        );
        if (comboCancelMove && fighter.startComboMove(comboCancelMove, null, opponent.position)) {
          return;
        }
      }
      const slot = resolveDirectionalSkillSlot(
        entry.action,
        entry.forwardHeld,
        entry.backHeld
      );
      // In Training Mode, if No-CD is ON, skills are free; if No-CD is OFF, test real 0/100/200/300 Rage spending!
      fighter.startSkill(slot, opponent.position, infCd, infCd);
    } else if (entry.action === 'awakened_super') {
      fighter.startConditionalSkill('Y_awakened', opponent.position, infCd);
    } else if (entry.action === 'desperation') {
      fighter.startConditionalSkill('P_desperation', opponent.position, infCd);
    } else if (entry.action === 'combo_finisher') {
      fighter.startConditionalSkill('F_finisher', opponent.position, infCd);
    }
  }

  private resolveCombatCollisions(nowMs: number): void {
    const combos = getCombosData();

    if (
      !this.hakiClash.active &&
      this.p1.activeAttack &&
      this.p2.activeAttack &&
      (this.p1.activeAttack.isSkill || this.p1.activeAttack.isUltimate) &&
      (this.p2.activeAttack.isSkill || this.p2.activeAttack.isUltimate) &&
      this.p1.position.distanceTo(this.p2.position) < 6.8
    ) {
      this.triggerHakiClash();
      return;
    }

    this.checkMeleeHit(
      this.p1,
      this.p2,
      nowMs,
      combos.perfectGuardWindowMs,
      combos.hitstopFrames
    );
    this.checkMeleeHit(
      this.p2,
      this.p1,
      nowMs,
      combos.perfectGuardWindowMs,
      combos.hitstopFrames
    );
    if (this.p1Assist) {
      this.checkMeleeHit(
        this.p1Assist.fighter,
        this.p2,
        nowMs,
        combos.perfectGuardWindowMs,
        combos.hitstopFrames
      );
    }
    if (this.p2Assist) {
      this.checkMeleeHit(
        this.p2Assist.fighter,
        this.p1,
        nowMs,
        combos.perfectGuardWindowMs,
        combos.hitstopFrames
      );
    }

    for (let i = this.projectiles.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles.projectiles[i];
      const attacker = p.ownerSlot === 1 ? this.p1 : this.p2;
      const defender = p.ownerSlot === 1 ? this.p2 : this.p1;

      this.arena.checkPropImpact(p.position, p.radius, p.damage);

      const defCenter = defender.position.clone().add(new THREE.Vector3(0, 1.8, 0));
      if (defender.invulnTimer <= 0 && p.position.distanceTo(defCenter) <= p.radius + 1.25) {
        this.applyHit(
          attacker,
          defender,
          {
            baseDamage: p.damage,
            knockback: p.knockback,
            launchY: 5.5,
            guardDamage: p.guardBreak ? 100 : 28,
            hakiGain: 6,
            unblockable: false,
            guardBreak: p.guardBreak,
            burn: p.burn,
            hakiLightning: p.hakiLightning,
            hitstopKey: 'skill',
            hitstopFrames: combos.hitstopFrames.skill,
            hitPos: p.position,
          },
          nowMs,
          combos.perfectGuardWindowMs
        );
        this.projectiles.removeAt(i);
      }
    }

    const sep = this.p2.position.clone().sub(this.p1.position);
    sep.y = 0;
    const d = sep.length();
    const minDist = 1.65;
    if (d > 0.001 && d < minDist && Math.abs(this.p1.position.y - this.p2.position.y) < 2.2) {
      const push = (minDist - d) * 0.5;
      sep.divideScalar(d);
      this.p1.position.addScaledVector(sep, -push);
      this.p2.position.addScaledVector(sep, push);
    }
  }

  private checkMeleeHit(
    attacker: Fighter,
    defender: Fighter,
    nowMs: number,
    perfectGuardWindowMs: number,
    hitstopFrames: { light: number; heavy: number; skill: number; ultimate: number }
  ): void {
    const atk = attacker.activeAttack;
    if (!atk || atk.hitsRemaining <= 0) return;
    if (atk.elapsed < atk.startupSec || atk.elapsed > atk.startupSec + atk.activeSec) return;
    if (atk.elapsed < atk.nextHitTime) return;
    if (defender.invulnTimer > 0 || defender.state === 'ko') return;

    const dist = attacker.position.distanceTo(defender.position);
    if (dist > atk.range) return;

    attacker.getForwardVector(_fwdVec);
    const toDef = defender.position.clone().sub(attacker.position).setY(0).normalize();
    const dot = _fwdVec.dot(toDef);
    if (!atk.isUltimate && !atk.skillSpec?.aoeRadius && dot < -0.25 && dist > 2.2) return;

    atk.hitsRemaining--;
    atk.nextHitTime = atk.elapsed + atk.hitInterval;
    atk.didHitEnemy = true;

    const isGatling = Boolean(atk.isGatlingStorm);
    let gatlingHitIndex = 0;
    let isGatlingFinisher = false;
    if (isGatling) {
      atk.gatlingHitIndex = (atk.gatlingHitIndex ?? 0) + 1;
      gatlingHitIndex = atk.gatlingHitIndex;
      isGatlingFinisher = atk.hitsRemaining === 0;
      if (isGatlingFinisher) {
        attacker.elasticLimbs?.gatlingPool.triggerFinisherPunch(8.4);
      }
    }

    const hitPos = attacker.position.clone().lerp(defender.position, 0.58);
    hitPos.y = Math.max(1.4, (attacker.position.y + defender.position.y) * 0.5 + 1.75);

    this.applyHit(
      attacker,
      defender,
      {
        baseDamage: atk.damage,
        knockback: isGatlingFinisher ? 25 : atk.knockback,
        launchY: isGatlingFinisher ? 8.8 : atk.launchY,
        guardDamage: atk.guardDamage,
        hakiGain: atk.hakiGain,
        unblockable: atk.unblockable,
        guardBreak: atk.guardBreak || isGatlingFinisher,
        burn: atk.burn,
        hakiLightning: atk.hakiLightning || isGatlingFinisher,
        hitstopKey: isGatlingFinisher ? 'ultimate' : atk.hitstopKey,
        hitstopFrames: hitstopFrames[atk.hitstopKey],
        hitPos,
        isGatling,
        gatlingHitIndex,
        isGatlingFinisher,
        isUltimate: atk.isUltimate,
        disableComboProration: atk.disableComboProration,
        skillType: atk.skillSpec?.type,
      },
      nowMs,
      perfectGuardWindowMs
    );
  }

  private applyHit(
    attacker: Fighter,
    defender: Fighter,
    hit: {
      baseDamage: number;
      knockback: number;
      launchY: number;
      guardDamage: number;
      hakiGain: number;
      unblockable: boolean;
      guardBreak: boolean;
      burn: boolean;
      hakiLightning: boolean;
      hitstopKey: 'light' | 'heavy' | 'skill' | 'ultimate';
      hitstopFrames: number;
      hitPos: THREE.Vector3;
      isGatling?: boolean;
      gatlingHitIndex?: number;
      isGatlingFinisher?: boolean;
      isUltimate?: boolean;
      disableComboProration?: boolean;
      skillType?: string;
    },
    nowMs: number,
    perfectGuardWindowMs: number
  ): void {
    const isPerfect = defender.isPerfectGuardWindow(nowMs, perfectGuardWindowMs);
    const atkStats = attacker.effectiveCombatStats;
    const defStats = defender.effectiveCombatStats;
    const isGatlingPreCheck = Boolean(hit.isGatling && !hit.isGatlingFinisher);
    const effectiveDefense =
      defender.armorShredTimer > 0 ? Math.max(0, defStats.defensePct - 25) : defStats.defensePct;
    const armorPen = atkStats.critPassive.effectId === 'ROOM_PIERCE' ? 35 : 0;

    const res = calculateHitOutcome({
      baseDamage: hit.baseDamage,
      attackerForm: attacker.currentForm,
      defenderForm: defender.currentForm,
      comboCount: attacker.comboHitCount + 1,
      isBlocking: defender.isBlocking,
      isPerfectGuard: isPerfect,
      unblockable: hit.unblockable,
      guardBreak: hit.guardBreak,
      defenderStamina: defender.stamina,
      guardDamage: hit.guardDamage,
      attackerAwakened: attacker.isAwakened,
      defenderAwakened: defender.isAwakened,
      disableComboProration: hit.disableComboProration,
      attackerPowerMult: atkStats.attackMult,
      defenderDefensePct: effectiveDefense,
      critRatePct: isGatlingPreCheck ? atkStats.critRatePct * 0.35 : atkStats.critRatePct,
      critDamageMult: atkStats.critDamageMult,
      armorPenetrationPct: armorPen,
    });

    if (res.wasPerfectParried) {
      defender.addRage(res.defenderRageGain);
      this.sound.playPerfectParry();
      this.slowMoTimer = 0.28;
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.09);
      this.vfx.spawnShockwave(hit.hitPos, 0x38bdf8, 0.8, 8.5, 0.4);
      this.spawnRadialImpactBurst(hit.hitPos, '#38bdf8', 0.075);
      this.spawnFloatingText(
        defender.position,
        'PERFECT GUARD!',
        '#38bdf8',
        1.28,
        `+${res.defenderRageGain} NỘ`
      );
      attacker.state = 'hitstun';
      attacker.stateTimer = 0.55;
      attacker.activeAttack = null;
      return;
    }

    const teamLead = attacker.slot === 1 ? this.p1 : this.p2;

    const isGatlingMicro = Boolean(hit.isGatling && !hit.isGatlingFinisher);
    const finalDamage = hit.isGatlingFinisher
      ? Math.round(res.finalDamage * 2.4)
      : res.finalDamage;

    defender.stamina = Math.max(0, defender.stamina - res.staminaDrain);
    defender.hp = Math.max(0, defender.hp - finalDamage);
    defender.timeSinceDamaged = 0;
    teamLead.totalDamageDealt += finalDamage;

    // Rune Lifesteal on unblocked hits
    if (!res.wasBlocked && atkStats.lifestealPct > 0 && teamLead.hp > 0 && finalDamage > 0) {
      const lifeHeal = Math.max(1, Math.round((finalDamage * atkStats.lifestealPct) / 100));
      teamLead.hp = Math.min(teamLead.maxHp, teamLead.hp + lifeHeal);
    }

    // Trigger Unique Per-Fighter Crit Passive when Critical Hit lands!
    if (res.isCrit && !res.wasBlocked && defender.hp > 0) {
      const passive = atkStats.critPassive;
      switch (passive.effectId) {
        case 'RAGE_SURGE':
          teamLead.addRage(14);
          break;
        case 'ARMOR_SHRED':
          defender.armorShredTimer = Math.max(defender.armorShredTimer, 4.0);
          defender.stamina = Math.max(0, defender.stamina - 18);
          break;
        case 'BLUE_BURN':
          defender.burnTimer = Math.max(defender.burnTimer, 3.0);
          break;
        case 'CONQUEROR_STAGGER':
          defender.stamina = Math.max(0, defender.stamina - 28);
          this.vfx.spawnHakiLightningBurst(hit.hitPos, 6, 0x9333ea);
          break;
        case 'QUAKE_SHOCKWAVE':
          if (!isGatlingMicro) {
            defender.hp = Math.max(0, defender.hp - 28);
            defender.stamina = Math.max(0, defender.stamina - 20);
            teamLead.totalDamageDealt += 28;
            this.vfx.spawnShockwave(hit.hitPos, 0xe2e8f0, 0.75, 5.2, 0.3);
            this.arena.spawnGroundCrack(defender.position, 4.2, 0x38bdf8);
          }
          break;
        case 'PHOENIX_HEAL': {
          const healAmt = Math.max(8, Math.round(teamLead.maxHp * 0.03));
          teamLead.hp = Math.min(teamLead.maxHp, teamLead.hp + healAmt);
          teamLead.addRage(6);
          if (!isGatlingMicro) {
            this.vfx.spawnHitBurst(teamLead.position, false, 0x22d3ee, false);
          }
          break;
        }
        case 'STRING_BLEED_PULL': {
          defender.bleedTimer = Math.max(defender.bleedTimer, 3.2);
          const pullDir = attacker.position.clone().sub(defender.position).setY(0);
          if (pullDir.lengthSq() > 0.25) {
            pullDir.normalize();
            defender.velocity.x += pullDir.x * 7.5;
            defender.velocity.z += pullDir.z * 7.5;
          }
          break;
        }
        case 'ROOM_PIERCE':
          defender.armorShredTimer = Math.max(defender.armorShredTimer, 3.5);
          if (!isGatlingMicro) {
            (['U_neutral', 'W_U', 'S_U', 'I_neutral', 'W_I', 'S_I'] as const).forEach((cdSlot) => {
              attacker.cooldowns[cdSlot] = Math.max(0, attacker.cooldowns[cdSlot] - 0.8);
            });
          }
          break;
        case 'FUTURE_LOCK':
          defender.rage = Math.max(0, defender.rage - 18);
          teamLead.addRage(15);
          break;
        case 'LIGHTNING_CHAIN':
          if (!isGatlingMicro) {
            defender.hp = Math.max(0, defender.hp - 24);
            teamLead.totalDamageDealt += 24;
            this.vfx.spawn3DLightningArcs(hit.hitPos, 4, 0xfacc15, 0.8);
          }
          break;
        case 'FROST_SLOW':
          defender.slowTimer = Math.max(defender.slowTimer, 2.8);
          break;
        case 'SOUL_DRAIN': {
          const drainHeal = Math.max(6, Math.round(teamLead.maxHp * 0.025));
          teamLead.hp = Math.min(teamLead.maxHp, teamLead.hp + drainHeal);
          teamLead.addRage(8);
          break;
        }
      }
    }

    // 3-Bar Rage Gauge gain (+6 hit, +9 taken, +3 guard, x1.5 when Awakened; shared across 3v3 lead!)
    if (isGatlingMicro) {
      teamLead.addRage(res.wasBlocked ? 0.5 : 1.2);
      defender.addRage(res.wasBlocked ? 1.0 : 3.2);
    } else {
      teamLead.addRage(res.attackerRageGain);
      defender.addRage(res.defenderRageGain);
    }

    // Check Crisis Awakening (HP <= 35%) & Desperation Art (HP <= 15%) immediately!
    defender.checkAndTriggerHpThresholds();
    if (defender.slot === 1) {
      this.sound.setLowHpHeartbeat(
        defender.hp > 0 && defender.hp / defender.maxHp <= 0.15
      );
    }

    if (res.wasBlocked) {
      if (isGatlingMicro) {
        this.sound.playGatlingHit(hit.gatlingHitIndex ?? 1);
      } else {
        this.sound.playPunchLight();
      }
      this.vfx.spawnShockwave(hit.hitPos, 0x94a3b8, 0.45, 2.8, 0.2);
      if (!isGatlingMicro || (hit.gatlingHitIndex ?? 0) % 5 === 0) {
        this.spawnFloatingText(
          hit.hitPos,
          `GUARD -${finalDamage}`,
          '#cbd5e1',
          0.84,
          !isGatlingMicro ? `+${res.defenderRageGain} NỘ` : undefined
        );
      }
      return;
    }

    if (teamLead.comboHitTimer <= 0) {
      teamLead.comboDamage = 0;
    }
    const prevCombo = teamLead.comboHitCount;
    teamLead.comboHitCount++;
    teamLead.comboDamage += finalDamage;
    teamLead.comboHitTimer = 2.4;
    teamLead.maxCombo = Math.max(teamLead.maxCombo, teamLead.comboHitCount);
    teamLead.skillEnergy = Math.min(
      teamLead.maxSkillEnergy,
      teamLead.skillEnergy + (isGatlingMicro ? 2.8 : 14)
    );
    defender.triggerHitFlash();

    // Online Combat Event Sync
    if (this.onlineMode && attacker.slot === 1 && !isGatlingMicro) {
      this.onLocalCombatSync?.({
        x: this.p1.position.x,
        y: this.p1.position.y,
        z: this.p1.position.z,
        facingYaw: this.p1.facingYaw,
        state: this.p1.state,
        formIndex: this.p1.formIndex,
        skillEnergy: this.p1.skillEnergy,
        rage: this.p1.rage,
        attackEvent: {
          damage: finalDamage,
          comboCount: teamLead.comboHitCount,
          moveName: teamLead.lastMoveLabel || 'Strike',
        },
      });
    }

    // Luffy Gear 5 White Star Gun Real-Time Face Indent + Dizzy 3D Stars!
    if (hit.skillType === 'white_star_gun_indent') {
      const punchDir = defender.position.clone().sub(attacker.position).setY(0);
      if (punchDir.lengthSq() < 0.01) attacker.getForwardVector(punchDir);
      punchDir.normalize();
      defender.rig.triggerFaceIndent?.(hit.hitPos, punchDir, 1.38);
      this.vfx.spawnDizzyStarsBurst(defender.position);
      this.spawnFloatingText(defender.position, 'WHITE STAR GUN! ★', '#fef08a', 1.36);
    }

    // Luffy Gear 5 Rubber World Elastic Ground Ripple on impacts!
    const anyGear5Active =
      (this.p1.spec.id === 'luffy' && this.p1.formIndex === 4) ||
      (this.p2.spec.id === 'luffy' && this.p2.formIndex === 4);
    if (anyGear5Active && !isGatlingMicro) {
      this.arena.rubberShader.spawnImpulse(
        defender.position,
        hit.isUltimate ? 12.0 : 7.5,
        hit.isUltimate ? 1.3 : 0.85
      );
    }

    if (prevCombo < 20 && teamLead.comboHitCount >= 20) {
      this.spawnFloatingText(
        teamLead.position,
        '20 COMBO! · MỞ KẾT LIỄU [F]',
        '#facc15',
        1.18
      );
    }

    if (hit.burn) {
      defender.burnTimer = Math.max(defender.burnTimer, 3.0);
    }

    // Weight-calibrated Hitstop: 40ms Light, 90ms Heavy/Skill, 150ms Finisher/Ultimate (0ms on Gatling 1..39!)
    const isFinisherBlow =
      Boolean(hit.isGatlingFinisher) ||
      Boolean(hit.isUltimate) ||
      hit.hitstopKey === 'ultimate';
    const isHeavyOrSkill =
      hit.hitstopKey === 'heavy' || hit.hitstopKey === 'skill' || hit.unblockable;

    if (!isGatlingMicro) {
      const stopSec = isFinisherBlow ? 0.15 : isHeavyOrSkill ? 0.09 : 0.04;
      this.hitstopTimer = Math.max(this.hitstopTimer, stopSec);
    }

    this.cameraRig.addTrauma(
      isFinisherBlow ? 0.85 : isGatlingMicro ? 0.09 : isHeavyOrSkill ? 0.48 : 0.2
    );

    const accentHex = attacker.getFormAccentHex();
    const accentCss = '#' + accentHex.toString(16).padStart(6, '0');

    if (isFinisherBlow || hit.unblockable || res.causedGuardBreak) {
      if (this.screenFlashesEnabled) {
        this.impactFrameMode = isFinisherBlow ? 'invert' : 'bw';
        this.impactFrameTimer = 0.075;
        this.triggerChromaticPunch(0.008, 0.25);
        this.spawnRadialImpactBurst(hit.hitPos, accentCss, 0.075);
      }
      this.arena.spawnGroundCrack(defender.position, 4.6, accentHex);
      this.rapierWorld.spawnPhysicalDebrisBurst(defender.position, 8, 0x94a3b8, accentHex, 13);
    } else if (isHeavyOrSkill && !isGatlingMicro) {
      if (this.screenFlashesEnabled) {
        this.triggerChromaticPunch(0.005, 0.2);
        this.spawnRadialImpactBurst(hit.hitPos, accentCss, 0.05);
      }
    }

    // Procedural Combat Audio
    if (isGatlingMicro) {
      this.sound.playGatlingHit(hit.gatlingHitIndex ?? 1);
    } else if (isFinisherBlow) {
      this.sound.playFinisherBoom();
    } else if (attacker.spec.id === 'zoro') {
      this.sound.playSwordSlash();
    } else if (isHeavyOrSkill) {
      this.sound.playPunchHeavy();
    } else {
      this.sound.playPunchLight();
    }

    if (!isGatlingMicro || (hit.gatlingHitIndex ?? 0) % 2 === 1) {
      this.vfx.spawnHitBurst(
        hit.hitPos,
        isHeavyOrSkill && !isGatlingMicro,
        accentHex,
        hit.hakiLightning && !isGatlingMicro
      );
    }
    if (hit.hakiLightning && !isGatlingMicro) {
      const lightningHex = attacker.spec.id === 'kaido' ? 0x9333ea : 0xef4444;
      this.vfx.spawnHakiLightningBurst(hit.hitPos, 5, lightningHex);
    }

    if (res.causedGuardBreak) {
      this.spawnFloatingText(hit.hitPos, 'GUARD BREAK!', '#ef4444', 1.35, `-${finalDamage}`);
    } else if (hit.isGatlingFinisher) {
      this.spawnFloatingText(hit.hitPos, `GATLING FINISHER! ${finalDamage}`, '#fde047', 1.38);
    } else if (res.isCrit && !isGatlingMicro) {
      this.spawnFloatingText(
        hit.hitPos,
        `CHÍ MẠNG! -${finalDamage}`,
        '#fde047',
        1.28,
        atkStats.critPassive.name
      );
    } else if (isFinisherBlow || hit.unblockable) {
      this.spawnFloatingText(hit.hitPos, `TUYỆT KỸ! ${finalDamage}`, '#fde047', 1.32);
    } else if (!isGatlingMicro || (hit.gatlingHitIndex ?? 0) % 3 === 0) {
      this.spawnFloatingText(
        hit.hitPos,
        `${finalDamage}`,
        isHeavyOrSkill ? '#fb923c' : '#ffffff',
        isGatlingMicro ? 0.82 : isHeavyOrSkill ? 1.1 : 0.92
      );
    }

    const hasSuperArmor =
      defender.activeAttack?.superArmor &&
      !hit.unblockable &&
      !res.causedGuardBreak &&
      !isFinisherBlow;

    if (!hasSuperArmor && defender.hp > 0) {
      const pushDir = defender.position.clone().sub(attacker.position).setY(0);
      if (pushDir.lengthSq() < 0.01) attacker.getForwardVector(pushDir);
      pushDir.normalize();

      const weight = defender.spec.baseStats.weight;
      if (isGatlingMicro) {
        // Micro-pushback (~0.04m per punch) keeps defender trapped inside the 25-degree Gatling cone!
        defender.velocity.x = pushDir.x * 1.35;
        defender.velocity.z = pushDir.z * 1.35;
        if (defender.position.y > 0.1) {
          defender.velocity.y = Math.max(defender.velocity.y, 1.8);
        }
        defender.activeAttack = null;
        defender.rig.setLimbStretch('none', 1);
        defender.state = 'hitstun';
        defender.stateTimer = 0.16;
      } else {
        defender.velocity.x = pushDir.x * (hit.knockback / weight);
        defender.velocity.z = pushDir.z * (hit.knockback / weight);
        if (hit.launchY !== 0) {
          defender.velocity.y = hit.launchY;
        }
        defender.activeAttack = null;
        defender.rig.setLimbStretch('none', 1);
        defender.state = hit.launchY > 6 ? 'launched' : 'hitstun';
        defender.stateTimer = res.causedGuardBreak
          ? 0.72
          : isFinisherBlow
            ? 0.65
            : isHeavyOrSkill
              ? 0.42
              : 0.25;
      }
    }

    // Jump Force Wall-Break Stage Transition ("AREA CHANGE!") when defender HP <= 50% and Heavy Smash / Charged Heavy / Ult lands near the arena edge!
    const atkMoveId = attacker.activeAttack?.comboMoveId;
    const isWallBreaker =
      isFinisherBlow ||
      hit.unblockable ||
      atkMoveId === 'heavy_2_smash' ||
      atkMoveId === 'haki_charged_unblockable';
    const defDist = Math.hypot(defender.position.x, defender.position.z);
    if (
      defender.hp > 0 &&
      !isGatlingMicro &&
      shouldTriggerAreaChange({
        distFromCenter: defDist,
        arenaRadius: getActiveArenaRadius(),
        isHeavyFinisherOrUlt: isWallBreaker,
        cooldownRemaining: this.areaChangeCooldown,
        defenderHpRatio: defender.hp / Math.max(1, defender.maxHp),
        forceLab: this.mode === 'training',
      })
    ) {
      this.triggerAreaChange(teamLead, defender);
    }

    if (defender.hp <= 0) {
      this.handleRoundKO(teamLead, defender);
    }
  }

  private triggerHakiClash(): void {
    this.hakiClash = {
      active: true,
      timeLeft: 2.5,
      maxTime: 2.5,
      p1Score: 0,
      p2Score: 0,
      balance: 0,
    };
    this.p1.activeAttack = null;
    this.p2.activeAttack = null;
    this.p1.velocity.set(0, 0, 0);
    this.p2.velocity.set(0, 0, 0);
    this.p1.faceTarget(this.p2.position);
    this.p2.faceTarget(this.p1.position);

    const mid = this.p1.position.clone().lerp(this.p2.position, 0.5);
    this.sound.playHakiClash();
    this.vfx.spawnHakiLightningBurst(mid, 14, 0xdc2626);
    this.arena.spawnGroundCrack(mid, 5.5, 0xdc2626);
    if (this.screenFlashesEnabled) {
      this.impactFrameMode = 'invert';
      this.impactFrameTimer = 0.08;
      this.triggerChromaticPunch(0.0085, 0.28);
    }
    this.cameraRig.addTrauma(0.85);
    this.showBanner('HAKI CLASH!', 'MASH J TO OVERPOWER!', '#ef4444');
  }

  private updateHakiClash(dt: number): void {
    if (!this.hakiClash.active) return;

    this.hakiClash.timeLeft -= dt;
    if (this.mode !== '2p_local') {
      this.hakiClash.p2Score += this.ai.updateHakiClash(dt, this.difficulty);
    }

    const diff = this.hakiClash.p1Score - this.hakiClash.p2Score;
    this.hakiClash.balance = THREE.MathUtils.clamp(diff / 10, -1, 1);

    if (Math.random() < 0.45) {
      const mid = this.p1.position.clone().lerp(this.p2.position, 0.5);
      mid.y += 1.9;
      this.vfx.spawnHakiLightningBurst(mid, 2, 0xdc2626);
    }

    if (this.hakiClash.timeLeft <= 0) {
      this.hakiClash.active = false;
      const winner = evaluateHakiClashWinner(this.hakiClash.p1Score, this.hakiClash.p2Score);
      const mid = this.p1.position.clone().lerp(this.p2.position, 0.5);
      this.sound.playHakiClash();
      this.vfx.spawnHakiLightningBurst(mid, 16, 0xfef08a);
      this.cameraRig.addTrauma(0.95);
      if (this.screenFlashesEnabled) {
        this.impactFrameMode = 'invert';
        this.impactFrameTimer = 0.085;
      }

      if (winner === 1) {
        this.resolveClashBlow(this.p1, this.p2);
      } else if (winner === 2) {
        this.resolveClashBlow(this.p2, this.p1);
      } else {
        this.showBanner('CLASH DRAW!', 'BOTH FIGHTERS BLOWN BACK!', '#f59e0b');
      }
    }
  }

  private resolveClashBlow(winner: Fighter, loser: Fighter): void {
    const dmg = Math.round(165 * winner.currentForm.multipliers.damage);
    loser.hp = Math.max(0, loser.hp - dmg);
    winner.totalDamageDealt += dmg;
    winner.addRage(45);
    loser.addRage(30);
    loser.checkAndTriggerHpThresholds();
    const push = loser.position.clone().sub(winner.position).setY(0).normalize();
    loser.velocity.set(push.x * 26, 9, push.z * 26);
    loser.state = 'launched';
    loser.stateTimer = 0.75;
    this.showBanner(
      `${winner.spec.name.toUpperCase()} WINS CLASH!`,
      `-${dmg} HAKI IMPACT`,
      '#fde047'
    );
    if (loser.hp <= 0) {
      this.handleRoundKO(winner, loser);
    }
  }

  private checkRingOut(fighter: Fighter): void {
    if (fighter.state === 'ko' || fighter.state === 'ringout') return;
    const dist = Math.hypot(fighter.position.x, fighter.position.z);
    const actR = getActiveArenaRadius();
    if (dist > actR && fighter.position.y < -2.0) {
      const penalty = calculateRingOutPenalty(
        fighter.maxHp,
        fighter.spec.devilFruitWeakness
      );
      fighter.hp = Math.max(1, fighter.hp - penalty.damage);
      fighter.checkAndTriggerHpThresholds();
      fighter.wetTimer = penalty.wetDurationSec;
      fighter.state = 'ringout';
      fighter.stateTimer = 0.45;
      fighter.invulnTimer = 1.0;

      this.sound.playWaterSplash();
      this.vfx.spawnWaterSplash(
        new THREE.Vector3(fighter.position.x, -1.8, fighter.position.z)
      );
      this.cameraRig.addTrauma(0.5);

      const safeDist = Math.min(20, actR * 0.64);
      const safeDir = new THREE.Vector3(-fighter.position.x, 0, -fighter.position.z).normalize();
      fighter.position.set(safeDir.x * -safeDist, 5.5, safeDir.z * -safeDist);
      fighter.velocity.set(safeDir.x * 6, 6, safeDir.z * 6);

      this.spawnFloatingText(
        fighter.position,
        fighter.spec.devilFruitWeakness ? 'DEVIL FRUIT RING-OUT!' : 'RING-OUT!',
        '#38bdf8',
        1.2,
        `-${penalty.damage} HP`
      );
    }
  }

  private handleRoundKO(winner: Fighter, loser: Fighter): void {
    if (this.mode === 'training') {
      loser.hp = loser.maxHp;
      loser.trailHp = loser.maxHp;
      return;
    }
    if (this.roundTransitionTimer > 0) return;

    loser.state = 'ko';
    loser.hp = 0;
    this.sound.stopGear5Drums();
    this.sound.setLowHpHeartbeat(false);
    this.sound.playFinisherBoom();
    this.slowMoTimer = 0.65;
    if (this.screenFlashesEnabled) {
      this.impactFrameMode = 'invert';
      this.impactFrameTimer = 0.11;
      this.triggerChromaticPunch(0.009, 0.32);
    }
    this.cameraRig.addTrauma(1.0);
    winner.roundsWon++;

    this.showBanner(
      'K.O.!',
      `${winner.spec.name.toUpperCase()} TAKES ROUND ${this.roundNumber}`,
      '#fde047'
    );

    if (winner.roundsWon >= 2) {
      this.winnerSlot = winner.slot;
      this.roundTransitionTimer = 1.65;
    } else {
      this.roundNumber++;
      this.roundTransitionTimer = 2.0;
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 85);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 6);
  }

  private tick(): void {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const instantFps = Math.min(120, 1 / rawDt);
    this.smoothedFps = this.smoothedFps * 0.9 + instantFps * 0.1;
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;

    if (this.impactFrameTimer > 0) {
      this.impactFrameTimer -= dt;
      if (this.impactFrameTimer <= 0) this.impactFrameMode = 'none';
    }
    if (this.impactBurstTimer > 0) {
      this.impactBurstTimer -= dt;
      if (this.impactBurstTimer <= 0) this.impactBurst = null;
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.banner = null;
    }
    const qteActive = Boolean(this.observationQte?.active);
    if (this.cinematic?.active && !qteActive) {
      this.cinematic.elapsed += dt;
      if (this.cinematic.elapsed >= this.cinematic.duration) {
        this.cinematic = null;
      }
    }

    this.floatingTexts = this.floatingTexts.filter((f) => now - f.createdAt < 950);

    if (this.phase === 'title') {
      if (this.inspectionStudio) {
        if (this.studioAutoSpinPauseTimer > 0) {
          this.studioAutoSpinPauseTimer = Math.max(0, this.studioAutoSpinPauseTimer - dt);
        } else {
          this.studioYaw += 0.25 * dt;
        }
        this.vfx.update(dt);
        this.p1.position.set(0, 0, 0);
        this.p1.update(dt, this.elapsed, _moveP1.set(0, 0, 0), this.p2, true, this.studioYaw);
        this.p1.position.set(0, 0, 0);
        this.p1.rig.root.position.set(0, 0, 0);
        this.p1.rig.root.rotation.y = this.studioYaw;
        const vw = Math.max(1, this.container.clientWidth || window.innerWidth || 1280);
        const vh = Math.max(1, this.container.clientHeight || window.innerHeight || 720);
        this.cameraRig.updateInspectionStudio(
          dt,
          this.p1.position,
          this.p1.rig.root.scale.y,
          vw,
          vh
        );
      } else {
        const lobbyGear5 =
          (this.p1.spec.id === 'luffy' && this.p1.formIndex === 4) ||
          (this.p2.spec.id === 'luffy' && this.p2.formIndex === 4);
        this.arena.update(dt, this.elapsed, 0, this.sunLight, lobbyGear5);
        this.vfx.update(dt);
        this.p1.update(dt, this.elapsed, _moveP1.set(0, 0, 0), this.p2, true, 0.38);
        this.p2.update(dt, this.elapsed, _moveP2.set(0, 0, 0), this.p1, true, -0.42);
        this.cameraRig.updateTitleShowcase(
          dt,
          this.elapsed,
          this.p1.position,
          this.p2.position,
          this.showcaseFocus
        );
      }
    } else if (this.phase === 'playing') {
      const casterFighter =
        this.cinematic?.casterSlot === 2 ? this.p2 : this.p1;
      const victimFighter =
        this.cinematic?.casterSlot === 2 ? this.p1 : this.p2;

      if (this.observationQte?.active) {
        this.updateObservationQte(dt);
        this.vfx.update(dt);
        this.cameraRig.updateCombat(
          dt,
          this.p1.position,
          this.p2.position,
          this.hakiClash.active,
          casterFighter.position,
          victimFighter.position
        );
      } else if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
        this.cameraRig.updateCombat(
          dt,
          this.p1.position,
          this.p2.position,
          this.hakiClash.active,
          casterFighter.position,
          victimFighter.position
        );
      } else {
        // 0.25x dramatic slow-motion during the 1.36s Sakuga Anime Movie Cutscene so 3D impact lands right as the cutscene punch finishes!
        const ultCutInSlow =
          this.cinematic?.active && this.cinematic.elapsed < 1.36;
        const timeScale = ultCutInSlow
          ? 0.25
          : this.slowMoTimer > 0
            ? 0.3
            : 1.0;
        if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
        const simDt = dt * timeScale;

        if (this.p1SwitchCd > 0) this.p1SwitchCd = Math.max(0, this.p1SwitchCd - simDt);
        if (this.p2SwitchCd > 0) this.p2SwitchCd = Math.max(0, this.p2SwitchCd - simDt);
        if (this.p1AssistCd > 0) this.p1AssistCd = Math.max(0, this.p1AssistCd - simDt);
        if (this.p2AssistCd > 0) this.p2AssistCd = Math.max(0, this.p2AssistCd - simDt);
        if (this.areaChangeCooldown > 0) {
          this.areaChangeCooldown = Math.max(0, this.areaChangeCooldown - simDt);
        }

        if (this.roundTransitionTimer > 0) {
          this.roundTransitionTimer -= dt;
          if (this.roundTransitionTimer <= 0) {
            if (this.winnerSlot !== null) {
              this.setPhase('gameover');
            } else {
              this.startRound();
            }
          }
        } else if (this.hakiClash.active) {
          this.updateHakiClash(dt);
        } else {
          if (this.mode !== 'training') {
            this.roundTimer = Math.max(0, this.roundTimer - simDt);
            if (this.roundTimer <= 0) {
              const p1Ratio = this.p1.hp / this.p1.maxHp;
              const p2Ratio = this.p2.hp / this.p2.maxHp;
              if (p1Ratio >= p2Ratio) this.handleRoundKO(this.p1, this.p2);
              else this.handleRoundKO(this.p2, this.p1);
            }
          }

          if (this.p1HeavyHold > 0 && this.heldKeys.has('KeyL')) {
            this.p1HeavyHold += simDt;
          }
          if (this.p2HeavyHold > 0 && this.heldKeys.has('Numpad3')) {
            this.p2HeavyHold += simDt;
          }
          // Hold [E] for 0.6s while transformed -> Revert to Base Form preserving gauge!
          if (this.p1AwakenHold > 0 && this.heldKeys.has('KeyE')) {
            this.p1AwakenHold += dt;
            if (
              this.p1AwakenHold >= 0.6 &&
              !this.p1AwakenDeTransformed &&
              this.p1.formIndex > 0
            ) {
              this.p1AwakenDeTransformed = true;
              this.p1.tryTransform(0, this.p2, true);
              this.emitHud();
            }
          }

          const effectiveBufferNow =
            this.lastInputConsumeMs > 0
              ? Math.min(now, this.lastInputConsumeMs + 150)
              : now;

          _moveP1.set(
            (this.heldKeys.has('KeyD') ? 1 : 0) - (this.heldKeys.has('KeyA') ? 1 : 0),
            0,
            (this.heldKeys.has('KeyS') ? 1 : 0) - (this.heldKeys.has('KeyW') ? 1 : 0)
          );
          this.network.sendLocalInput({
            frame: this.network.currentFrame + 1,
            slot: 1,
            moveX: _moveP1.x,
            moveZ: _moveP1.z,
            actionsMask: this.heldKeys.has('KeyK') ? NET_ACTION_BITS.GUARD : 0,
            timestampMs: now,
          });
          this.processPlayerBuffer(this.p1, this.p2, this.p1Buffer, _moveP1, effectiveBufferNow);

          const aiTacticalHooks = {
            onTriggerAwakenButton: () => this.triggerAwakenButton(2),
            onTriggerAssist: () => this.tryCallAssist(2),
            onTriggerSwitch: () => this.tryTagSwitch(2, 1),
            onTriggerAerialChase: () => this.tryHighSpeedChase(2),
            hasIncomingProjectileNearby: () =>
              this.projectiles.projectiles.some(
                (proj) =>
                  proj.ownerSlot === 1 &&
                  proj.position.distanceTo(this.p2.position) < 9.5
              ),
          };

          if (this.mode === '2p_local') {
            _moveP2.set(
              (this.heldKeys.has('ArrowRight') ? 1 : 0) -
                (this.heldKeys.has('ArrowLeft') ? 1 : 0),
              0,
              (this.heldKeys.has('ArrowDown') ? 1 : 0) -
                (this.heldKeys.has('ArrowUp') ? 1 : 0)
            );
            this.processPlayerBuffer(this.p2, this.p1, this.p2Buffer, _moveP2, effectiveBufferNow);
          } else if (this.mode === '1p_ai') {
            _moveP2.copy(
              this.ai.computeMoveAndAct(
                simDt,
                now,
                this.p2,
                this.p1,
                this.difficulty,
                aiTacticalHooks
              )
            );
          } else {
            _moveP2.copy(
              this.ai.computeTrainingDummy(
                simDt,
                now,
                this.p2,
                this.p1,
                this.trainingDummyMode,
                this.difficulty,
                aiTacticalHooks
              )
            );
          }
          this.lastInputConsumeMs = now;

          const isTraining = this.mode === 'training';
          this.p1.update(simDt, this.elapsed, _moveP1, this.p2, isTraining);
          this.p2.update(simDt, this.elapsed, _moveP2, this.p1, isTraining);

          if (this.p1Assist) {
            this.p1Assist.timer -= simDt;
            this.p1Assist.fighter.update(
              simDt,
              this.elapsed,
              _zeroMove.set(0, 0, 0),
              this.p2,
              true
            );
            if (this.p1Assist.timer <= 0) {
              this.vfx.spawnJumpForceTagBurst(
                this.p1Assist.fighter.position,
                this.p1Assist.fighter.getFormAccentHex()
              );
              this.p1Assist.fighter.activeAttack = null;
              this.p1Assist.fighter.elasticLimbs?.cancelAll();
              this.p1Assist = null;
              this.syncSquadVisibility();
            }
          }
          if (this.p2Assist) {
            this.p2Assist.timer -= simDt;
            this.p2Assist.fighter.update(
              simDt,
              this.elapsed,
              _zeroMove.set(0, 0, 0),
              this.p1,
              true
            );
            if (this.p2Assist.timer <= 0) {
              this.vfx.spawnJumpForceTagBurst(
                this.p2Assist.fighter.position,
                this.p2Assist.fighter.getFormAccentHex()
              );
              this.p2Assist.fighter.activeAttack = null;
              this.p2Assist.fighter.elasticLimbs?.cancelAll();
              this.p2Assist = null;
              this.syncSquadVisibility();
            }
          }

          this.projectiles.update(simDt, (ownerSlot) =>
            ownerSlot === 1 ? this.p2.position : this.p1.position
          );
          this.resolveCombatCollisions(now);
          this.checkRingOut(this.p1);
          this.checkRingOut(this.p2);
        }

        const edgeDanger = Math.max(
          THREE.MathUtils.clamp(
            (Math.hypot(this.p1.position.x, this.p1.position.z) - 15) / 7,
            0,
            1
          ),
          THREE.MathUtils.clamp(
            (Math.hypot(this.p2.position.x, this.p2.position.z) - 15) / 7,
            0,
            1
          )
        );
        const combatGear5 =
          (this.p1.spec.id === 'luffy' && this.p1.formIndex === 4) ||
          (this.p2.spec.id === 'luffy' && this.p2.formIndex === 4);
        this.arena.update(simDt, this.elapsed, edgeDanger, this.sunLight, combatGear5);
        this.rapierWorld.update(simDt);
        this.vfx.update(simDt);
        if (this.onlineMode) {
          this.onlineSyncAcc += dt;
          if (this.onlineSyncAcc >= 0.066) {
            this.onlineSyncAcc = 0;
            this.onLocalCombatSync?.({
              x: this.p1.position.x,
              y: this.p1.position.y,
              z: this.p1.position.z,
              facingYaw: this.p1.facingYaw,
              state: this.p1.state,
              formIndex: this.p1.formIndex,
              skillEnergy: this.p1.skillEnergy,
              rage: this.p1.rage,
            });
          }
        }
        this.network.advanceSimulationFrame(
          this.p1.position,
          this.p2.position,
          this.p1.hp,
          this.p2.hp,
          this.p1.rage,
          this.p2.rage,
          this.stage
        );
        this.cameraRig.updateCombat(
          dt,
          this.p1.position,
          this.p2.position,
          this.hakiClash.active,
          casterFighter.position,
          victimFighter.position
        );
      }
    }

    this.renderScene(dt);

    this.hudEmitAcc += dt;
    if (this.observationQte?.active || this.hudEmitAcc >= 0.1) {
      this.hudEmitAcc = 0;
      this.emitHud();
    }

    this.scheduleNextFrame();
  }

  private buildSquadHudState(teamSlot: 1 | 2): FighterHudState {
    const active = teamSlot === 1 ? this.p1 : this.p2;
    const opp = teamSlot === 1 ? this.p2 : this.p1;
    const squad = teamSlot === 1 ? this.p1Squad : this.p2Squad;
    const activeIdx = teamSlot === 1 ? this.p1ActiveIdx : this.p2ActiveIdx;
    const assist = teamSlot === 1 ? this.p1Assist : this.p2Assist;

    const benchIndices = [0, 1, 2].filter((idx) => idx !== activeIdx && idx < squad.length);
    const bench: BenchMemberHudState[] = benchIndices.map((idx, orderZero) => {
      const bf = squad[idx];
      const bfForm = bf.currentForm;
      const bfFormName =
        bf.spec.id === 'luffy' && bf.formIndex === 3
          ? bf.subMode === 'boundman'
            ? 'Gear 4: Boundman'
            : 'Gear 4: Snakeman'
          : bfForm.name;
      return {
        benchOrder: (orderZero + 1) as 1 | 2,
        characterId: bf.spec.id,
        name: bf.spec.name,
        formIndex: bf.formIndex,
        formName: bfFormName,
        isGear5: bf.spec.id === 'luffy' && bf.formIndex === 4,
        assistActive: assist?.fighter === bf,
      };
    });

    const canHighSpeedChase =
      opp.state === 'launched' ||
      (!opp.isGrounded && opp.position.y > 1.75 && opp.state === 'hitstun');

    const infHaki = this.mode === 'training' && this.trainingInfiniteCooldowns && teamSlot === 1;
    const awakenReady =
      active.formIndex >= active.spec.forms.length - 1
        ? 'none'
        : infHaki
          ? 'max'
          : getAwakenReadyState(active.rage, active.haki);

    return {
      ...active.toHudState(),
      bench: this.teamFormat === '3v3' ? bench : [],
      switchCooldown: Number((teamSlot === 1 ? this.p1SwitchCd : this.p2SwitchCd).toFixed(1)),
      maxSwitchCooldown: TAG_SWITCH_COOLDOWN_SEC,
      assistCooldown: Number((teamSlot === 1 ? this.p1AssistCd : this.p2AssistCd).toFixed(1)),
      maxAssistCooldown: PARTNER_ASSIST_COOLDOWN_SEC,
      canHighSpeedChase,
      awakenReady,
    };
  }

  private emitHud(): void {
    if (!this.p1 || !this.p2) return;
    this.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      teamFormat: this.teamFormat,
      difficulty: this.difficulty,
      stage: this.stage,
      weather: this.weather,
      graphicsQuality: this.graphicsQuality,
      fps: Math.round(this.smoothedFps),
      trainingDummyMode: this.trainingDummyMode,
      trainingInfiniteCooldowns: this.trainingInfiniteCooldowns,
      freeCamera: this.cameraRig?.freeCameraEnabled ?? false,
      customVrmLoaded: Boolean(this.customP1Vrm || this.customP1UniversalAvatar),
      customVrmName: this.customP1UniversalAvatar?.name ?? this.customP1Vrm?.name ?? null,
      roundNumber: this.roundNumber,
      roundTimer: Math.ceil(this.roundTimer),
      p1SquadIds: [...this.p1SquadIds] as [CharacterId, CharacterId, CharacterId],
      p2SquadIds: [...this.p2SquadIds] as [CharacterId, CharacterId, CharacterId],
      p1: this.buildSquadHudState(1),
      p2: this.buildSquadHudState(2),
      hakiClash: { ...this.hakiClash },
      cinematic: this.cinematic ? { ...this.cinematic } : null,
      observationQte: this.observationQte
        ? {
            active: this.observationQte.active,
            phase: this.observationQte.phase,
            defenderSlot: this.observationQte.defenderSlot,
            isHumanDefender: this.observationQte.isHumanDefender,
            stageTimeLeft: this.observationQte.stageTimeLeft,
            stageDuration: this.observationQte.stageDuration,
            sequence: [...this.observationQte.sequence],
            sequenceIndex: this.observationQte.sequenceIndex,
            dragValue: this.observationQte.dragValue,
            dragZoneStart: this.observationQte.dragZoneStart,
            dragZoneEnd: this.observationQte.dragZoneEnd,
            timingRing: this.observationQte.timingRing,
            timingTargetMin: this.observationQte.timingTargetMin,
            timingTargetMax: this.observationQte.timingTargetMax,
            rageCost: this.observationQte.rageCost,
          }
        : null,
      impactBurst: this.impactBurst ? { ...this.impactBurst } : null,
      floatingTexts: [...this.floatingTexts],
      banner: this.banner ? { ...this.banner } : null,
      impactFrameMode: this.impactFrameMode,
      inputHistory: [...this.inputHistory],
      winnerSlot: this.winnerSlot,
      muted: this.sound.muted,
      showcaseFocus: this.showcaseFocus,
      onlineMode: this.onlineMode,
      bossRaidHud: this.bossRaidHud,
      treasureRushHud: this.treasureRushHud,
      isRecordingVideo: this.isRecordingVideo,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.unsubscribeSettings?.();
    this.unsubscribeSettings = null;
    this.chromaTween?.kill();
    if (this.mediaRecorder && this.isRecordingVideo) {
      try {
        this.mediaRecorder.stop();
      } catch {
        // Ignore stop errors on dispose
      }
      this.isRecordingVideo = false;
    }
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.resizeObserver?.disconnect();
    this.projectiles?.clearAll();
    this.rapierWorld.dispose();
    this.network.disconnect();
    this.customP1Vrm?.dispose();
    this.customP1UniversalAvatar?.dispose();
    this.customP2UniversalAvatar?.dispose();
    this.studioBgTexture?.dispose();
    if (this.studioGroup) {
      this.studioGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
    }
    this.cameraRig?.dispose();
    this.vfx?.dispose();
    this.arena?.dispose();
    this.composer?.dispose();
    this.assetManager.dispose();
    this.sound.dispose();
    this.renderer?.dispose();
  }
}
