import * as THREE from 'three';
import CameraControls from 'camera-controls';
import gsap from 'gsap';

CameraControls.install({ THREE });

const _mid = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();
const _side = new THREE.Vector3();

interface UltimateSequenceState {
  active: boolean;
  elapsed: number;
  duration: number;
  casterPos: THREE.Vector3;
  victimPos: THREE.Vector3;
  casterYaw: number;
}

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  private currentPos = new THREE.Vector3(0, 7.5, 19);
  private currentLook = new THREE.Vector3(0, 2.2, 0);
  private trauma = 0;
  private shakeClock = 0;
  private cinematicTimer = 0;
  private cinematicTarget = new THREE.Vector3();
  private cinematicOffset = new THREE.Vector3(0, 2.5, 7.5);
  private introSweepTimer = 0;
  private targetFov = 48;

  // 3-Stage Cinematic Ultimate Director (Caster Orbit -> Victim Impact -> Wide Arena Crater)
  private ultSeq: UltimateSequenceState = {
    active: false,
    elapsed: 0,
    duration: 2.6,
    casterPos: new THREE.Vector3(),
    victimPos: new THREE.Vector3(),
    casterYaw: 0,
  };

  // Interactive Free Orbit Camera powered by `camera-controls` (Training Mode / Photo Inspect)
  public freeCameraEnabled = false;
  private orbitControls: CameraControls | null = null;
  private inspectionZoom = 1;
  private titleZoom = 1;
  private wideArenaMode = false;

  // GSAP Awakening 150-Degree Heroic Low-Angle Orbit Cutscene (`[E]` Awaken)
  private gsapAwaken = {
    active: false,
    orbitRad: 0,
    dist: 5.2,
    height: 1.35,
    fov: 36,
    casterPos: new THREE.Vector3(),
  };
  private awakenTimeline: gsap.core.Timeline | null = null;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(48, aspect, 0.25, 480);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  public resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  public setInspectionViewOffset(
    enabled: boolean,
    viewportW: number,
    viewportH: number
  ): void {
    if (enabled && viewportW >= 1024 && viewportH > 0) {
      this.camera.setViewOffset(
        viewportW,
        viewportH,
        viewportW * 0.29,
        0,
        viewportW,
        viewportH
      );
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
  }

  public adjustInspectionZoom(delta: number): void {
    this.inspectionZoom = THREE.MathUtils.clamp(this.inspectionZoom + delta, 0.55, 2.2);
  }

  public resetInspectionZoom(): void {
    this.inspectionZoom = 1;
  }

  public adjustTitleZoom(delta: number): void {
    this.titleZoom = THREE.MathUtils.clamp(this.titleZoom + delta, 0.6, 1.8);
  }

  public setWideArenaMode(wide: boolean): void {
    this.wideArenaMode = wide;
  }

  public updateInspectionStudio(
    dt: number,
    targetPos: THREE.Vector3,
    modelScale: number,
    viewportW: number,
    viewportH: number
  ): void {
    const s = Math.max(0.85, Math.min(3.3, modelScale));
    const zoomNorm = THREE.MathUtils.clamp((this.inspectionZoom - 0.55) / (2.2 - 0.55), 0, 1);
    const lookY = targetPos.y + THREE.MathUtils.lerp(1.18 * s, 1.02 * s, zoomNorm);
    const dist = 8.95 * Math.pow(s, 0.96) * this.inspectionZoom;
    const camY = targetPos.y + THREE.MathUtils.lerp(1.42 * s, 1.24 * s, zoomNorm);

    _desiredLook.set(targetPos.x, lookY, targetPos.z);
    _desiredPos.set(targetPos.x, camY, targetPos.z + dist);

    const k = 1 - Math.exp(-8.5 * dt);
    this.currentPos.lerp(_desiredPos, k);
    this.currentLook.lerp(_desiredLook, k);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);

    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 38, 7, dt);
    if (viewportW >= 1024 && viewportH > 0) {
      this.camera.setViewOffset(
        viewportW,
        viewportH,
        viewportW * 0.29,
        0,
        viewportW,
        viewportH
      );
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
  }

  public setFreeCamera(enabled: boolean, domElement?: HTMLElement): void {
    this.freeCameraEnabled = enabled;
    if (enabled && domElement) {
      if (!this.orbitControls) {
        this.orbitControls = new CameraControls(this.camera, domElement);
        this.orbitControls.smoothTime = 0.16;
        this.orbitControls.draggingSmoothTime = 0.08;
        this.orbitControls.minDistance = 3.5;
        this.orbitControls.maxDistance = 95;
        this.orbitControls.maxPolarAngle = Math.PI * 0.49;
      }
      this.orbitControls.enabled = true;
      this.orbitControls.setLookAt(
        this.currentPos.x,
        this.currentPos.y,
        this.currentPos.z,
        this.currentLook.x,
        this.currentLook.y,
        this.currentLook.z,
        false
      );
    } else if (this.orbitControls) {
      this.orbitControls.getPosition(this.currentPos);
      this.orbitControls.getTarget(this.currentLook);
      this.orbitControls.enabled = false;
    }
  }

  private traumaScale = 1.0;

  public setTraumaScale(v: number): void {
    this.traumaScale = THREE.MathUtils.clamp(v, 0, 1.5);
  }

  public addTrauma(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount * this.traumaScale);
  }

  public triggerCinematicZoom(
    targetPos: THREE.Vector3,
    facingYaw: number,
    durationSec: number,
    distance = 6.2
  ): void {
    this.cinematicTimer = Math.max(this.cinematicTimer, durationSec);
    this.cinematicTarget.copy(targetPos);
    this.cinematicTarget.y += 2.0;
    const angle = facingYaw + 0.42;
    this.cinematicOffset.set(
      Math.sin(angle) * distance,
      1.6,
      Math.cos(angle) * distance
    );
    this.targetFov = 40;
  }

  /**
   * Jump Force `[E]` Awakening Cutscene powered by `gsap`:
   * Orbits 150 degrees around the awakening fighter from a dramatic low hero angle (`1.1s`)!
   */
  public triggerGsapAwakeningOrbit(
    casterPos: THREE.Vector3,
    facingYaw: number,
    durationSec = 1.1
  ): void {
    this.awakenTimeline?.kill();
    this.gsapAwaken.active = true;
    this.gsapAwaken.casterPos.copy(casterPos);
    this.gsapAwaken.orbitRad = facingYaw - 0.85;
    this.gsapAwaken.dist = 4.6;
    this.gsapAwaken.height = 1.18;
    this.gsapAwaken.fov = 35;

    const endOrbit = facingYaw + 1.76; // ~150 degrees sweep!
    this.awakenTimeline = gsap
      .timeline({
        onComplete: () => {
          this.gsapAwaken.active = false;
          this.targetFov = 46;
        },
      })
      .to(
        this.gsapAwaken,
        {
          orbitRad: endOrbit,
          dist: 6.4,
          height: 2.25,
          duration: durationSec,
          ease: 'power2.inOut',
        },
        0
      )
      .to(
        this.gsapAwaken,
        {
          fov: 45,
          duration: durationSec * 0.45,
          ease: 'back.out(1.6)',
        },
        durationSec * 0.55
      );
  }

  /**
   * Launches a 3-Stage Anime Ultimate Camera Sequence (`2.6s` total):
   * - Stage 1 (`0.00 - 0.90s`): Heroic low-angle orbit around the caster inflating/charging their Ultimate.
   * - Stage 2 (`0.90 - 1.85s`): Dramatic over-the-shoulder / victim impact angle framing the colossal strike.
   * - Stage 3 (`1.85 - 2.60s`): Wide arena pullback showcasing the shockwave crater & knockback arc.
   */
  public triggerUltimateSequence(
    casterPos: THREE.Vector3,
    victimPos: THREE.Vector3,
    casterYaw: number,
    durationSec = 2.6
  ): void {
    this.ultSeq.active = true;
    this.ultSeq.elapsed = 0;
    this.ultSeq.duration = durationSec;
    this.ultSeq.casterPos.copy(casterPos);
    this.ultSeq.victimPos.copy(victimPos);
    this.ultSeq.casterYaw = casterYaw;
    this.cinematicTimer = 0;
  }

  public skipUltimateSequence(): void {
    if (!this.ultSeq.active) return;
    this.ultSeq.active = false;
    this.ultSeq.elapsed = 0;
    this.targetFov = 46;
  }

  public get isUltimateCinematicActive(): boolean {
    return this.ultSeq.active;
  }

  public triggerRoundIntroVista(): void {
    this.introSweepTimer = 0.85;
  }

  public resetToArena(): void {
    this.cinematicTimer = 0;
    this.awakenTimeline?.kill();
    this.gsapAwaken.active = false;
    this.ultSeq.active = false;
    this.ultSeq.elapsed = 0;
    this.trauma = 0;
    this.targetFov = 48;
    if (this.orbitControls) {
      this.freeCameraEnabled = false;
      this.orbitControls.enabled = false;
    }
  }

  /**
   * Title screen showcase framing: orbits smoothly around the live 3D fighters posing
   * on the Grand Line island while showcasing the pirate ship, waterfall, and ocean vista!
   */
  public updateTitleShowcase(
    dt: number,
    elapsed: number,
    p1Pos: THREE.Vector3,
    p2Pos: THREE.Vector3,
    focusSlot: 1 | 2
  ): void {
    const focus = focusSlot === 1 ? p1Pos : p2Pos;
    const midX = (p1Pos.x + p2Pos.x) * 0.5;
    const midZ = (p1Pos.z + p2Pos.z) * 0.5;
    const orbit = Math.sin(elapsed * 0.32) * 0.28;

    _desiredLook.set(
      THREE.MathUtils.lerp(midX, focus.x, 0.22),
      2.12,
      THREE.MathUtils.lerp(midZ, focus.z, 0.22)
    );
    const orbitRadius = 10.6 * this.titleZoom;
    _desiredPos.set(
      _desiredLook.x + Math.sin(orbit) * orbitRadius,
      3.15 + Math.sin(elapsed * 0.5) * 0.16,
      _desiredLook.z + Math.cos(orbit) * orbitRadius
    );

    const k = 1 - Math.exp(-4.5 * dt);
    this.currentPos.lerp(_desiredPos, k);
    this.currentLook.lerp(_desiredLook, k);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);

    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 43, 5, dt);
    this.camera.updateProjectionMatrix();
  }

  /**
   * Dynamic Anime Arena Camera + 3-Stage Ultimate Director + Free Orbit Camera (`camera-controls`).
   */
  public updateCombat(
    dt: number,
    p1Pos: THREE.Vector3,
    p2Pos: THREE.Vector3,
    hakiClashActive: boolean,
    liveCasterPos?: THREE.Vector3,
    liveVictimPos?: THREE.Vector3
  ): void {
    this.shakeClock += dt;

    if (this.freeCameraEnabled && this.orbitControls) {
      this.orbitControls.update(dt);
      this.orbitControls.getPosition(this.currentPos);
      this.orbitControls.getTarget(this.currentLook);
      return;
    }

    let posLerpRate = 7.0;
    let lookLerpRate = 9.5;

    if (this.ultSeq.active) {
      this.ultSeq.elapsed += dt;
      if (liveCasterPos) this.ultSeq.casterPos.copy(liveCasterPos);
      if (liveVictimPos) this.ultSeq.victimPos.copy(liveVictimPos);

      const t = this.ultSeq.elapsed;
      const dur = Math.max(0.5, this.ultSeq.duration);

      if (t >= dur) {
        this.ultSeq.active = false;
        this.targetFov = 46;
      } else if (t < 0.9) {
        // Stage 1: Heroic close-up orbit around the charging caster & Giant Haki Fist!
        const u = t / 0.9;
        const orbitAngle = this.ultSeq.casterYaw + 0.55 - u * 0.72;
        const dist = 5.4 + u * 1.2;
        _desiredLook.set(
          this.ultSeq.casterPos.x,
          Math.max(1.9, this.ultSeq.casterPos.y + 2.35),
          this.ultSeq.casterPos.z
        );
        _desiredPos.set(
          this.ultSeq.casterPos.x + Math.sin(orbitAngle) * dist,
          Math.max(1.4, this.ultSeq.casterPos.y + 1.55 + u * 0.8),
          this.ultSeq.casterPos.z + Math.cos(orbitAngle) * dist
        );
        this.targetFov = 38;
        posLerpRate = 11.5;
        lookLerpRate = 14.0;
      } else if (t < 1.85) {
        // Stage 2: Dramatic impact framing between caster's colossal strike and the victim!
        const u = (t - 0.9) / 0.95;
        _mid.lerpVectors(this.ultSeq.casterPos, this.ultSeq.victimPos, 0.62);
        const sideAngle = this.ultSeq.casterYaw + 1.18 + u * 0.25;
        const dist = 8.8 + u * 2.2;
        _desiredLook.set(_mid.x, Math.max(1.8, _mid.y + 1.9), _mid.z);
        _desiredPos.set(
          _mid.x + Math.sin(sideAngle) * dist,
          Math.max(2.4, _mid.y + 3.1),
          _mid.z + Math.cos(sideAngle) * dist
        );
        this.targetFov = 43;
        posLerpRate = 10.0;
        lookLerpRate = 12.5;
      } else {
        // Stage 3: Wide arena pullback showcasing the shockwave ring, ground fissures, and launch!
        _mid.addVectors(p1Pos, p2Pos).multiplyScalar(0.5);
        _desiredLook.set(_mid.x, Math.max(1.8, _mid.y + 1.8), _mid.z);
        _desiredPos.set(_mid.x, 8.8, _mid.z + 20.5);
        this.targetFov = 50;
        posLerpRate = 6.5;
        lookLerpRate = 8.5;
      }
    } else if (this.gsapAwaken.active) {
      if (liveCasterPos) {
        this.gsapAwaken.casterPos.copy(liveCasterPos);
      }
      _desiredLook.set(
        this.gsapAwaken.casterPos.x,
        Math.max(1.75, this.gsapAwaken.casterPos.y + 1.95),
        this.gsapAwaken.casterPos.z
      );
      _desiredPos.set(
        this.gsapAwaken.casterPos.x + Math.sin(this.gsapAwaken.orbitRad) * this.gsapAwaken.dist,
        Math.max(1.15, this.gsapAwaken.casterPos.y + this.gsapAwaken.height),
        this.gsapAwaken.casterPos.z + Math.cos(this.gsapAwaken.orbitRad) * this.gsapAwaken.dist
      );
      this.targetFov = this.gsapAwaken.fov;
      posLerpRate = 16.0;
      lookLerpRate = 18.0;
    } else if (this.cinematicTimer > 0) {
      this.cinematicTimer = Math.max(0, this.cinematicTimer - dt);
      _desiredLook.copy(this.cinematicTarget);
      _desiredPos.copy(this.cinematicTarget).add(this.cinematicOffset);
      if (this.cinematicTimer === 0) {
        this.targetFov = 45;
      }
    } else if (this.introSweepTimer > 0) {
      this.introSweepTimer = Math.max(0, this.introSweepTimer - dt);
      const t = this.introSweepTimer / 0.85;
      _mid.addVectors(p1Pos, p2Pos).multiplyScalar(0.5);
      _desiredLook.set(_mid.x, 2.2, _mid.z);
      _desiredPos.set(
        _mid.x + Math.sin(t * 0.9) * 8.5,
        5.8 + t * 4.5,
        _mid.z + 18.5 + t * 5.5
      );
      this.targetFov = 49;
    } else if (hakiClashActive) {
      _mid.addVectors(p1Pos, p2Pos).multiplyScalar(0.5);
      _desiredLook.set(_mid.x, Math.max(1.9, _mid.y + 1.75), _mid.z);
      _desiredPos.set(_mid.x, _mid.y + 3.2, _mid.z + 9.2);
      this.targetFov = 40;
    } else {
      _mid.addVectors(p1Pos, p2Pos).multiplyScalar(0.5);
      const dist = p1Pos.distanceTo(p2Pos);

      _side.subVectors(p2Pos, p1Pos);
      _side.y = 0;
      const horizLen = _side.length();
      let perpX = 0;
      let perpZ = 1;
      if (horizLen > 0.2) {
        const nx = -_side.z / horizLen;
        const nz = _side.x / horizLen;
        if (nz >= 0) {
          perpX = nx;
          perpZ = nz;
        } else {
          perpX = -nx;
          perpZ = -nz;
        }
      }

      const camDirX = THREE.MathUtils.lerp(0, perpX, 0.35);
      const camDirZ = THREE.MathUtils.lerp(1, perpZ, 0.35);
      const norm = Math.hypot(camDirX, camDirZ) || 1;

      const maxDist = this.wideArenaMode ? 36.5 : 26.5;
      const maxHeight = this.wideArenaMode ? 15.8 : 12.5;
      const maxFov = this.wideArenaMode ? 56 : 53;
      const baseDist = this.wideArenaMode ? 10.6 : 9.2;

      const camDist = THREE.MathUtils.clamp(baseDist + dist * 0.7, 10.6, maxDist);
      const camHeight = THREE.MathUtils.clamp(
        3.8 + dist * 0.23 + _mid.y * 0.45,
        3.8,
        maxHeight
      );

      _desiredLook.set(_mid.x, Math.max(1.65, _mid.y + 1.75), _mid.z);
      _desiredPos.set(
        _mid.x + (camDirX / norm) * camDist,
        camHeight,
        _mid.z + (camDirZ / norm) * camDist
      );
      this.targetFov = THREE.MathUtils.clamp(43 + dist * 0.28, 43, maxFov);
    }

    const kPos = 1 - Math.exp(-posLerpRate * dt);
    const kLook = 1 - Math.exp(-lookLerpRate * dt);
    this.currentPos.lerp(_desiredPos, kPos);
    this.currentLook.lerp(_desiredLook, kLook);

    // Smooth Perlin-like multi-sine trauma shake (never harsh random per-frame white noise!)
    this.trauma = Math.max(0, this.trauma - dt * 2.2);
    const shake = this.trauma * this.trauma;
    const sc = this.shakeClock;
    const waveX = Math.sin(sc * 37.0) * 0.58 + Math.sin(sc * 61.3 + 1.2) * 0.42;
    const waveY = Math.cos(sc * 41.7 + 0.6) * 0.56 + Math.sin(sc * 53.9) * 0.44;
    const shakeX = waveX * 1.15 * shake;
    const shakeY = waveY * 0.95 * shake;

    this.camera.position.set(
      this.currentPos.x + shakeX,
      Math.max(1.2, this.currentPos.y + shakeY),
      this.currentPos.z
    );
    this.camera.lookAt(
      this.currentLook.x + shakeX * 0.35,
      this.currentLook.y + shakeY * 0.35,
      this.currentLook.z
    );

    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.targetFov, 6.5, dt);
    this.camera.updateProjectionMatrix();
  }

  public dispose(): void {
    this.awakenTimeline?.kill();
    this.awakenTimeline = null;
    this.orbitControls?.dispose();
    this.orbitControls = null;
  }
}
