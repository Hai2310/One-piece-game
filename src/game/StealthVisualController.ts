import * as THREE from 'three';
import {
  BatchedRenderer,
  ConstantColor,
  ConstantValue,
  IntervalValue,
  ParticleSystem,
  RenderMode,
  SizeOverLife,
  SphereEmitter,
  Vector3 as QuarksVector3,
  Vector4 as QuarksVector4,
  PiecewiseBezier,
  Bezier,
} from 'three.quarks';
import {
  BUSH_BALANCE,
  type MirageAfterimageNetState,
  type MobaBushVfxEvent,
} from '../../shared/bushConfig';

interface ActiveSilhouetteFx {
  mesh: THREE.Group;
  bodyMat: THREE.MeshBasicMaterial;
  rimMat: THREE.MeshBasicMaterial;
  ttl: number;
  maxTtl: number;
}

interface ActiveGlintSprite {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  ttl: number;
  maxTtl: number;
  baseY: number;
}

function createCrossedEyeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 96;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 96, 96);
    ctx.fillStyle = 'rgba(8, 17, 34, 0.85)';
    ctx.beginPath();
    ctx.arc(48, 48, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Eye outline
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(22, 48);
    ctx.quadraticCurveTo(48, 24, 74, 48);
    ctx.quadraticCurveTo(48, 72, 22, 48);
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(48, 48, 9, 0, Math.PI * 2);
    ctx.fill();

    // Bold stealth slash
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(24, 70);
    ctx.lineTo(72, 26);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSixthSenseGlintTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    // Manga starburst spike
    ctx.fillStyle = '#fef08a';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 5;
    ctx.beginPath();
    const cx = 64;
    const cy = 64;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 2 === 0 ? 52 : 24;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 58px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#991b1b';
    ctx.fillText('!', cx, cy + 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftQuarksParticleTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.75)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Manages client visuals for the Reactive Anime Brush System:
 * - Stealthed ally overhead crossed-eye indicator
 * - Smart Edge Ring within < 1.8m of nearest bush perimeter
 * - Mirage Bamboo monochrome manga silhouettes (1.2s)
 * - Hit-Flash white-red manga silhouettes (0.45s) & Sixth-Sense (!) glint (0.35s)
 * - Pooled `three.quarks` BatchedRenderer VFX bursts for leaves, smoke, electricity, & regrowth
 */
export class StealthVisualController {
  private readonly root = new THREE.Group();
  private readonly scene: THREE.Scene;


  private readonly silhouetteHeadGeo: THREE.SphereGeometry;
  private readonly silhouetteTorsoGeo: THREE.CapsuleGeometry;
  private readonly crossedEyeTex: THREE.CanvasTexture;
  private readonly glintTex: THREE.CanvasTexture;
  private readonly quarksTex: THREE.CanvasTexture;

  private readonly allyEyeSprites = new Map<string, THREE.Sprite>();
  private readonly mirageMeshes = new Map<string, ActiveSilhouetteFx>();
  private readonly hitFlashMeshes: ActiveSilhouetteFx[] = [];
  private readonly glints: ActiveGlintSprite[] = [];
  private readonly processedEventIds = new Set<string>();

  private quarksBatch: BatchedRenderer | null = null;
  private quarksInitialized = false;
  private readonly quarkPools = new Map<string, ParticleSystem[]>();
  private readonly poolCursor = new Map<string, number>();

  private disposed = false;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.root.name = 'StealthVisualController';
    this.scene.add(this.root);

    this.silhouetteHeadGeo = new THREE.SphereGeometry(0.32, 10, 8);
    this.silhouetteTorsoGeo = new THREE.CapsuleGeometry(0.36, 0.9, 6, 10);
    this.crossedEyeTex = createCrossedEyeTexture();
    this.glintTex = createSixthSenseGlintTexture();
    this.quarksTex = createSoftQuarksParticleTexture();
    // One figure that is never shown, so that the first hero who slips into a bush does not hold the picture.
    const sample = this.createSilhouetteMesh(0, 0, 1, 0, 0, 0, 0);
    sample.mesh.visible = false;
    sample.mesh.traverse((o) => { if ((o as THREE.Mesh).isMesh) ((o as THREE.Mesh).material as THREE.Material).userData.firstDraw = true; });
  }

  private initQuarksPools(): void {
    try {
      const batch = new BatchedRenderer();
      this.quarksBatch = batch;
      this.root.add(batch);

      const createBurstPool = (
        key: string,
        count: number,
        startColor: QuarksVector4,
        _endColor: QuarksVector4,
        particleCount: number,
        speedMin: number,
        speedMax: number,
        sizeMin: number,
        sizeMax: number,
        lifeMin: number,
        lifeMax: number
      ) => {
        const list: ParticleSystem[] = [];
        for (let i = 0; i < count; i++) {
          const mat = new THREE.MeshBasicMaterial({
            map: this.quarksTex,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          const sys = new ParticleSystem({
            duration: 1.0,
            looping: false,
            autoDestroy: false,
            startLife: new IntervalValue(lifeMin, lifeMax),
            startSpeed: new IntervalValue(speedMin, speedMax),
            startSize: new IntervalValue(sizeMin, sizeMax),
            startColor: new ConstantColor(startColor),
            worldSpace: true,
            emissionOverTime: new ConstantValue(0),
            emissionBursts: [
              {
                time: 0,
                count: new ConstantValue(particleCount),
                cycle: 1,
                interval: 0.01,
                probability: 1,
              },
            ],
            shape: new SphereEmitter({
              radius: 1.4,
              thickness: 0.8,
              arc: Math.PI * 2,
            }),
            material: mat,
            renderMode: RenderMode.BillBoard,
            behaviors: [
              new SizeOverLife(
                new PiecewiseBezier([[new Bezier(1, 0.9, 0.4, 0), 0]])
              ),
            ],
          });
          sys.emitter.position.set(0, -999, 0);
          sys.pause();
          this.root.add(sys.emitter);
          batch.addSystem(sys);
          list.push(sys);
        }
        this.quarkPools.set(key, list);
        this.poolCursor.set(key, 0);
      };

      createBurstPool(
        'leaf_scatter',
        3,
        new QuarksVector4(0.35, 0.95, 0.55, 0.95),
        new QuarksVector4(0.15, 0.65, 0.3, 0.0),
        14,
        2.5,
        6.5,
        0.38,
        0.72,
        0.45,
        0.85
      );
      createBurstPool(
        'smoke_plume',
        2,
        new QuarksVector4(0.18, 0.2, 0.24, 0.9),
        new QuarksVector4(0.08, 0.09, 0.12, 0.0),
        18,
        0.8,
        2.6,
        1.1,
        2.1,
        1.1,
        1.9
      );
      createBurstPool(
        'electric_spark',
        3,
        new QuarksVector4(0.35, 0.92, 1.0, 1.0),
        new QuarksVector4(0.95, 0.98, 1.0, 0.0),
        12,
        4.0,
        9.0,
        0.28,
        0.65,
        0.25,
        0.48
      );
      createBurstPool(
        'regrow_ring',
        2,
        new QuarksVector4(0.42, 1.0, 0.68, 0.95),
        new QuarksVector4(0.98, 0.85, 0.35, 0.0),
        14,
        1.2,
        3.2,
        0.42,
        0.78,
        0.65,
        1.15
      );
      createBurstPool(
        'mirage_puff',
        2,
        new QuarksVector4(0.55, 0.95, 1.0, 0.9),
        new QuarksVector4(0.8, 0.95, 1.0, 0.0),
        12,
        1.4,
        4.2,
        0.45,
        0.85,
        0.4,
        0.75
      );
      void QuarksVector3;
    } catch {
      this.quarksBatch = null;
    }
  }

  private playQuarksBurst(key: string, x: number, y: number, z: number): void {
    if (this.disposed) return;
    if (!this.quarksInitialized) {
      this.quarksInitialized = true;
      this.initQuarksPools();
    }
    const list = this.quarkPools.get(key);
    if (!list || list.length === 0) return;
    const cur = this.poolCursor.get(key) ?? 0;
    const sys = list[cur % list.length];
    this.poolCursor.set(key, (cur + 1) % list.length);
    sys.emitter.position.set(x, y + 0.5, z);
    sys.restart();
  }

  private createSilhouetteMesh(
    bodyHex: number,
    rimHex: number,
    ttl: number,
    x: number,
    y: number,
    z: number,
    yaw: number
  ): ActiveSilhouetteFx {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = yaw;

    const bodyMat = new THREE.MeshBasicMaterial({
      color: bodyHex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const rimMat = new THREE.MeshBasicMaterial({
      color: rimHex,
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });

    const torso = new THREE.Mesh(this.silhouetteTorsoGeo, bodyMat);
    torso.position.y = 0.95;
    const torsoRim = new THREE.Mesh(this.silhouetteTorsoGeo, rimMat);
    torsoRim.position.y = 0.95;
    torsoRim.scale.setScalar(1.14);

    const head = new THREE.Mesh(this.silhouetteHeadGeo, bodyMat);
    head.position.y = 1.86;
    const headRim = new THREE.Mesh(this.silhouetteHeadGeo, rimMat);
    headRim.position.y = 1.86;
    headRim.scale.setScalar(1.16);

    grp.add(torsoRim, torso, headRim, head);
    this.root.add(grp);

    return { mesh: grp, bodyMat, rimMat, ttl, maxTtl: ttl };
  }

  public syncFromSnapshot(
    events: ReadonlyArray<MobaBushVfxEvent> | undefined,
    mirages: ReadonlyArray<MirageAfterimageNetState> | undefined,
    localUid: string,
    onLocalAmbushHit?: () => void
  ): void {
    if (this.disposed) return;

    if (mirages) {
      const liveIds = new Set<string>();
      for (let i = 0; i < mirages.length; i++) {
        const m = mirages[i];
        liveIds.add(m.id);
        if (!this.mirageMeshes.has(m.id)) {
          const fx = this.createSilhouetteMesh(
            0x0f172a,
            0x38bdf8,
            Math.max(0.25, m.remainingSec || BUSH_BALANCE.mirageDurationSec),
            m.x,
            m.y,
            m.z,
            m.facingYaw
          );
          this.mirageMeshes.set(m.id, fx);
        }
      }
      for (const [id, fx] of this.mirageMeshes.entries()) {
        if (!liveIds.has(id)) {
          this.root.remove(fx.mesh);
          fx.bodyMat.dispose();
          fx.rimMat.dispose();
          this.mirageMeshes.delete(id);
        }
      }
    }

    if (events) {
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (this.processedEventIds.has(ev.id)) continue;
        this.processedEventIds.add(ev.id);
        if (this.processedEventIds.size > 240) {
          this.processedEventIds.clear();
          this.processedEventIds.add(ev.id);
        }

        switch (ev.kind) {
          case 'bush_sheared':
            this.playQuarksBurst('leaf_scatter', ev.x, ev.y, ev.z);
            break;
          case 'bush_smoke':
            this.playQuarksBurst('smoke_plume', ev.x, ev.y, ev.z);
            break;
          case 'bush_electrified':
            this.playQuarksBurst('electric_spark', ev.x, ev.y, ev.z);
            break;
          case 'bush_regrowing':
            this.playQuarksBurst('regrow_ring', ev.x, ev.y, ev.z);
            break;
          case 'mirage_spawn':
            this.playQuarksBurst('mirage_puff', ev.x, ev.y, ev.z);
            break;
          case 'chain_stealth_flash':
          case 'ambush_leaf_slash':
            this.playQuarksBurst('leaf_scatter', ev.x, ev.y, ev.z);
            if (ev.kind === 'ambush_leaf_slash' && ev.actorUid === localUid) {
              onLocalAmbushHit?.();
            }
            break;
          case 'hit_flash_silhouette':
            if (this.hitFlashMeshes.length < 8) {
              this.hitFlashMeshes.push(
                this.createSilhouetteMesh(
                  0xffffff,
                  0xef4444,
                  ev.durationSec || BUSH_BALANCE.hitFlashDurationSec,
                  ev.x,
                  ev.y,
                  ev.z,
                  ev.facingYaw ?? 0
                )
              );
            }
            break;
          case 'sixth_sense_glint': {
            const mat = new THREE.SpriteMaterial({
              map: this.glintTex,
              transparent: true,
              opacity: 1,
              depthTest: false,
            });
            const spr = new THREE.Sprite(mat);
            spr.position.set(ev.x, ev.y + 0.3, ev.z);
            spr.scale.set(1.5, 1.5, 1);
            spr.renderOrder = 25;
            this.root.add(spr);
            this.glints.push({
              sprite: spr,
              mat,
              ttl: ev.durationSec || BUSH_BALANCE.sixthSenseDurationSec,
              maxTtl: ev.durationSec || BUSH_BALANCE.sixthSenseDurationSec,
              baseY: ev.y + 0.3,
            });
            break;
          }
          case 'awakening_tremor':
            this.playQuarksBurst('regrow_ring', ev.x, ev.y + 0.4, ev.z);
            break;
        }
      }
    }
  }

  public update(
    dt: number,
    allyStealthList: ReadonlyArray<{
      uid: string;
      x: number;
      y: number;
      z: number;
      headOffsetY: number;
      inBush: boolean;
      revealed: boolean;
    }>
  ): void {
    if (this.disposed) return;

    if (this.quarksBatch) {
      this.quarksBatch.update(Math.min(0.05, Math.max(0.001, dt)));
    }

    // Crossed-eye stealth indicators over stealthed allied heroes
    const seenAllyUids = new Set<string>();
    for (let i = 0; i < allyStealthList.length; i++) {
      const a = allyStealthList[i];
      if (!a.inBush) continue;
      seenAllyUids.add(a.uid);
      let spr = this.allyEyeSprites.get(a.uid);
      if (!spr) {
        const mat = new THREE.SpriteMaterial({
          map: this.crossedEyeTex,
          transparent: true,
          opacity: 0.92,
          depthTest: false,
        });
        spr = new THREE.Sprite(mat);
        spr.scale.set(0.85, 0.85, 1);
        spr.renderOrder = 22;
        this.root.add(spr);
        this.allyEyeSprites.set(a.uid, spr);
      }
      spr.visible = true;
      spr.position.set(a.x, a.y + a.headOffsetY + 0.55, a.z);
      (spr.material as THREE.SpriteMaterial).color.setHex(a.revealed ? 0xfbbf24 : 0xffffff);
    }
    for (const [uid, spr] of this.allyEyeSprites.entries()) {
      if (!seenAllyUids.has(uid)) {
        spr.visible = false;
      }
    }

    // 3) Fade Mirage & Hit-Flash manga silhouettes
    for (const [id, fx] of this.mirageMeshes.entries()) {
      fx.ttl -= dt;
      if (fx.ttl <= 0) {
        this.root.remove(fx.mesh);
        fx.bodyMat.dispose();
        fx.rimMat.dispose();
        this.mirageMeshes.delete(id);
      } else {
        const alpha = Math.min(1, fx.ttl / fx.maxTtl);
        fx.bodyMat.opacity = 0.68 * alpha;
        fx.rimMat.opacity = 0.9 * alpha;
      }
    }

    for (let i = this.hitFlashMeshes.length - 1; i >= 0; i--) {
      const fx = this.hitFlashMeshes[i];
      fx.ttl -= dt;
      if (fx.ttl <= 0) {
        this.root.remove(fx.mesh);
        fx.bodyMat.dispose();
        fx.rimMat.dispose();
        this.hitFlashMeshes.splice(i, 1);
      } else {
        const alpha = Math.min(1, fx.ttl / fx.maxTtl);
        fx.bodyMat.opacity = 0.85 * alpha;
        fx.rimMat.opacity = 1.0 * alpha;
        fx.mesh.scale.setScalar(1.0 + (1 - alpha) * 0.14);
      }
    }

    // 4) Sixth-Sense glint (!) bounce & fade
    for (let i = this.glints.length - 1; i >= 0; i--) {
      const g = this.glints[i];
      g.ttl -= dt;
      if (g.ttl <= 0) {
        this.root.remove(g.sprite);
        g.mat.dispose();
        this.glints.splice(i, 1);
      } else {
        const p = 1 - g.ttl / g.maxTtl;
        g.sprite.position.y = g.baseY + Math.sin(p * Math.PI) * 0.45;
        g.sprite.scale.setScalar(1.35 + Math.sin(p * Math.PI) * 0.55);
        g.mat.opacity = 1 - p * p;
      }
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.scene.remove(this.root);
    this.silhouetteHeadGeo.dispose();
    this.silhouetteTorsoGeo.dispose();
    this.crossedEyeTex.dispose();
    this.glintTex.dispose();
    this.quarksTex.dispose();

    for (const spr of this.allyEyeSprites.values()) {
      (spr.material as THREE.SpriteMaterial).dispose();
    }
    this.allyEyeSprites.clear();

    for (const fx of this.mirageMeshes.values()) {
      fx.bodyMat.dispose();
      fx.rimMat.dispose();
    }
    this.mirageMeshes.clear();

    for (const fx of this.hitFlashMeshes) {
      fx.bodyMat.dispose();
      fx.rimMat.dispose();
    }
    this.hitFlashMeshes.length = 0;

    for (const g of this.glints) {
      g.mat.dispose();
    }
    this.glints.length = 0;

    for (const list of this.quarkPools.values()) {
      for (const sys of list) {
        sys.dispose();
      }
    }
    this.quarkPools.clear();
    this.poolCursor.clear();
  }
}
