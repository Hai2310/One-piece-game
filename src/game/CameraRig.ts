import * as THREE from 'three';
import CameraControls from 'camera-controls';
import gsap from 'gsap';
import { damp, damp3 } from 'maath/easing';
import { createNoise2D, type NoiseFunction2D } from 'simplex-noise';
import { UNION } from '../../shared/unions';
import { getActiveArenaRadius } from './combatRules';
import { dampedSpringCoeffs, fovPunchEnvelope, springImpulseForPeak, type SpringCoeffs } from './impactFeel';

CameraControls.install({ THREE });

const _mid = new THREE.Vector3();
const _fitDir = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();
const _side = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _shakeEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _shakeQuat = new THREE.Quaternion();
const _kickDir = new THREE.Vector3();
const _kickCoeffs: SpringCoeffs = { xx: 1, xv: 0, vx: 0, vv: 1 };
// Directional kick spring: ~3.5 Hz, slightly under-damped (≈23% overshoot, settles in ~0.35 s).
const KICK_OMEGA = 22;
const KICK_ZETA = 0.42;
const KICK_IMPULSE_PER_M = springImpulseForPeak(1, KICK_OMEGA, KICK_ZETA);

function clearDampState(target: object): void {
  delete (target as { __damp?: Record<string, number> }).__damp;
}

function sanitizeVec3(
  v: THREE.Vector3,
  fbX: number,
  fbY: number,
  fbZ: number,
  maxAbs = 145
): THREE.Vector3 {
  if (!Number.isFinite(v.x) || Math.abs(v.x) > maxAbs) v.x = fbX;
  if (!Number.isFinite(v.y) || Math.abs(v.y) > maxAbs) v.y = fbY;
  if (!Number.isFinite(v.z) || Math.abs(v.z) > maxAbs) v.z = fbZ;
  return v;
}

export type UltimateCameraStyle = 'standard' | 'sky_colossus' | 'wide_cataclysm' | 'triple_union_showcase';

interface UltimateSequenceState {
  active: boolean;
  elapsed: number;
  duration: number;
  casterPos: THREE.Vector3;
  victimPos: THREE.Vector3;
  casterYaw: number;
  style: UltimateCameraStyle;
  casterHeight: number;
}

/** A part of the screen, in pixels, that no panel covers. */
export interface StageArea {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface InspectionStudioBounds {
  width: number;
  height: number;
  depth: number;
  centerY?: number;
}

/** The hero stands left of a panel on a wide screen, and on a phone held sideways. */
function isSplitView(w: number, h: number): boolean {
  return h > 0 && (w >= 1024 || (h <= 480 && w > h));
}

/**
 * Where the hero stands in the hero demo, as shifts of the picture in pixels.
 * On an upright screen the 3D stage is only the strip above the details (HeroShowcaseModal
 * gives it 44 % of a phone, 38 % of a tablet), between its title and its buttons.
 */
function inspectionFrame(
  w: number,
  h: number,
  area: StageArea | null
): { x: number; y: number; heightFrac: number; widthFrac: number } {
  if (area && h > 0) {
    return {
      x: w / 2 - (area.left + area.width / 2),
      y: h / 2 - (area.top + area.height / 2),
      heightFrac: (area.height / h) * 0.86,
      widthFrac: (area.width / w) * 0.94,
    };
  }
  if (h <= 0 || isSplitView(w, h)) return { x: w * 0.29, y: 0, heightFrac: 0.74, widthFrac: 0.37 };
  const top = 62;
  const bottom = Math.max(top + 120, h * (w < 640 ? 0.44 : 0.38) - 98);
  return { x: 0, y: h / 2 - (top + bottom) / 2, heightFrac: (bottom - top) / h, widthFrac: 0.86 };
}

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;
  private currentPos = new THREE.Vector3(0, 5.2, 13.8);
  private currentLook = new THREE.Vector3(0, 1.85, 0);
  private trauma = 0;
  private shakeClock = 0;
  private impactFovKick = 0;
  private impactRollRad = 0;
  private impactRollSign = 1;
  private cinematicTimer = 0;
  private cinematicTarget = new THREE.Vector3();
  private cinematicOffset = new THREE.Vector3(0, 2.5, 7.5);
  private introSweepTimer = 0;
  private targetFov = 48;
  private readonly fovState: { fov: number; __damp?: Record<string, number> } = { fov: 48 };
  private readonly noise2D: NoiseFunction2D = createNoise2D();

  // 3-Stage Cinematic Ultimate Director (Caster Orbit -> Victim Impact -> Wide Arena Crater)
  private ultSeq: UltimateSequenceState = {
    active: false,
    elapsed: 0,
    duration: 2.6,
    casterPos: new THREE.Vector3(),
    victimPos: new THREE.Vector3(),
    casterYaw: 0,
    style: 'standard',
    casterHeight: 3.2,
  };

  // Interactive Free Orbit Camera powered by `camera-controls` (Training Mode / Photo Inspect)
  public freeCameraEnabled = false;
  private orbitControls: CameraControls | null = null;
  private inspectionZoom = 1;
  private titleZoom = 1;
  private wideArenaMode = false;
  private sharedScreen = false;
  private tacticalPeekTarget: { x: number; z: number } | null = null;
  private mobaCameraMode = false;
  private mobaCameraLocked = true;
  private mobaFollowHeading = false;
  private mobaManualOrbitCooldown = 0;
  private mobaLookAheadX = 0;
  private mobaLookAheadZ = 0;
  private mobaFreePanX = 0;
  private mobaFreePanZ = 0;
  private mobaYawDeg = 0;
  private mobaPitchDeg = 48;
  private mobaZoomDist = 25;
  /** Metres further back for something very wide (a joint ultimate); eases in and out. */
  public mobaWide = 0;
  private mobaWideEase = 0;
  private mobaTargetZoomDist = 25;
  /** 0..1: camera eased back so that a river boss fits the frame. */
  private mobaBossEase = 0;
  private mobaBossNear = false;
  private lastViewOffsetEnabled = false;
  /** Where the page on top lets the hero stand; null = the usual places above. */
  private inspectionArea: StageArea | null = null;
  private lastViewportW = 0;
  private lastViewportH = 0;

  // GSAP Awakening 150-Degree Heroic Low-Angle Orbit Cutscene (`[E]` Awaken)
  private gsapAwaken = {
    active: false,
    orbitRad: 0,
    dist: 5.2,
    height: 1.35,
    lookLift: 0,
    fov: 36,
    casterPos: new THREE.Vector3(),
  };
  private awakenTimeline: gsap.core.Timeline | null = null;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(48, aspect, 0.25, 620);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  public resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** The page on top tells which part of the screen it leaves free for the hero (see HeroStageArea). */
  public setInspectionArea(area: StageArea | null): void {
    this.inspectionArea = area;
    this.lastViewportW = -1; // place the picture anew with the next frame
  }

  public setInspectionViewOffset(
    enabled: boolean,
    viewportW: number,
    viewportH: number
  ): void {
    const wantOffset = enabled && viewportH > 0;
    if (
      wantOffset === this.lastViewOffsetEnabled &&
      (!wantOffset || (viewportW === this.lastViewportW && viewportH === this.lastViewportH))
    ) {
      return;
    }
    this.lastViewOffsetEnabled = wantOffset;
    this.lastViewportW = viewportW;
    this.lastViewportH = viewportH;
    if (wantOffset) {
      const { x, y } = inspectionFrame(viewportW, viewportH, this.inspectionArea);
      this.camera.setViewOffset(viewportW, viewportH, x, y, viewportW, viewportH);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
  }

  public adjustInspectionZoom(delta: number): void {
    this.inspectionZoom = THREE.MathUtils.clamp(this.inspectionZoom + delta, 0.45, 2.4);
  }

  public resetInspectionZoom(): void {
    this.inspectionZoom = 1;
  }

  public adjustTitleZoom(delta: number): void {
    this.titleZoom = THREE.MathUtils.clamp(this.titleZoom + delta, 0.52, 2.0);
  }

  public setWideArenaMode(wide: boolean): void {
    this.wideArenaMode = wide;
  }

  public setTacticalPeekTarget(target: { x: number; z: number } | null): void {
    this.tacticalPeekTarget = target ? { x: target.x, z: target.z } : null;
  }

  public setMobaCameraMode(enabled: boolean): void {
    const next = Boolean(enabled);
    if (this.mobaCameraMode !== next) {
      this.mobaCameraMode = next;
      if (next) {
        this.mobaCameraLocked = true;
      }
      clearDampState(this.currentPos);
      clearDampState(this.currentLook);
      clearDampState(this.fovState);
    }
    const desiredNear = next ? 0.45 : 0.25;
    const desiredFar = next ? 760 : 620;
    if (this.camera.near !== desiredNear || this.camera.far !== desiredFar) {
      this.camera.near = desiredNear;
      this.camera.far = desiredFar;
      this.camera.updateProjectionMatrix();
    }
  }

  public isMobaCameraLocked(): boolean {
    return this.mobaCameraLocked;
  }

  public setMobaCameraLocked(locked: boolean, snapHeroPos?: THREE.Vector3): void {
    this.mobaCameraLocked = Boolean(locked);
    if (snapHeroPos) {
      this.mobaFreePanX = THREE.MathUtils.clamp(snapHeroPos.x, -114, 114);
      this.mobaFreePanZ = THREE.MathUtils.clamp(snapHeroPos.z, -114, 114);
    }
  }

  public panMobaCamera(screenRightInput: number, screenForwardInput: number, dt: number): void {
    const hasInput =
      Math.abs(screenRightInput) > 0.0001 || Math.abs(screenForwardInput) > 0.0001;
    if (!hasInput) return;

    this.mobaCameraLocked = false;
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(1, dt) : 0;
    if (safeDt <= 0) return;

    const len = Math.hypot(screenRightInput, screenForwardInput);
    const invScale = len > 1 ? 1 / len : 1;
    const rightInput = screenRightInput * invScale;
    const forwardInput = screenForwardInput * invScale;

    // Camera looks from (focus + sin(yaw), focus + cos(yaw)) toward focus:
    // Horizontal forward (into battlefield) = (-sin(yaw), -cos(yaw)); right = (cos(yaw), -sin(yaw)).
    const yawRad = THREE.MathUtils.degToRad(this.mobaYawDeg);
    const fwdX = -Math.sin(yawRad);
    const fwdZ = -Math.cos(yawRad);
    const rightX = Math.cos(yawRad);
    const rightZ = -Math.sin(yawRad);

    const panSpeed = 56;
    const deltaX = (rightX * rightInput + fwdX * forwardInput) * panSpeed * safeDt;
    const deltaZ = (rightZ * rightInput + fwdZ * forwardInput) * panSpeed * safeDt;

    this.mobaFreePanX = THREE.MathUtils.clamp(this.mobaFreePanX + deltaX, -114, 114);
    this.mobaFreePanZ = THREE.MathUtils.clamp(this.mobaFreePanZ + deltaZ, -114, 114);
  }

  public rotateMobaCamera(yawDeltaDeg: number, pitchDeltaDeg: number): void {
    const hasYaw = Number.isFinite(yawDeltaDeg) && Math.abs(yawDeltaDeg) > 0.001;
    const hasPitch = Number.isFinite(pitchDeltaDeg) && Math.abs(pitchDeltaDeg) > 0.001;
    if (hasYaw || hasPitch) {
      this.mobaManualOrbitCooldown = 1.8;
    }
    if (Number.isFinite(yawDeltaDeg)) {
      let nextYaw = (this.mobaYawDeg + yawDeltaDeg) % 360;
      if (nextYaw > 180) nextYaw -= 360;
      if (nextYaw <= -180) nextYaw += 360;
      this.mobaYawDeg = nextYaw;
    }
    if (Number.isFinite(pitchDeltaDeg)) {
      this.mobaPitchDeg = THREE.MathUtils.clamp(this.mobaPitchDeg + pitchDeltaDeg, 18, 78);
    }
  }

  public resetMobaCamera(heroPos?: THREE.Vector3): void {
    this.mobaYawDeg = 0;
    this.mobaPitchDeg = 48;
    this.mobaTargetZoomDist = 25;
    this.mobaCameraLocked = true;
    this.mobaManualOrbitCooldown = 0;
    this.mobaLookAheadX = 0;
    this.mobaLookAheadZ = 0;
    if (heroPos) {
      this.mobaFreePanX = THREE.MathUtils.clamp(heroPos.x, -114, 114);
      this.mobaFreePanZ = THREE.MathUtils.clamp(heroPos.z, -114, 114);
    }
  }

  public setMobaFollowHeading(enabled: boolean): void {
    this.mobaFollowHeading = Boolean(enabled);
    if (!this.mobaFollowHeading) {
      this.mobaLookAheadX = 0;
      this.mobaLookAheadZ = 0;
    }
  }

  public isMobaFollowHeading(): boolean {
    return this.mobaFollowHeading;
  }

  public updateMobaFollowHeading(
    dt: number,
    worldMoveX: number,
    worldMoveZ: number,
    isMoving: boolean
  ): void {
    const safeDt = dt > 0 ? Math.min(0.1, dt) : 0;
    if (safeDt <= 0) return;

    this.mobaManualOrbitCooldown = Math.max(0, this.mobaManualOrbitCooldown - safeDt);
    const len = Math.hypot(worldMoveX, worldMoveZ);
    if (!this.mobaFollowHeading || !this.mobaCameraLocked || !isMoving || len < 1e-4) {
      const relaxAlpha = 1 - Math.exp(-5 * safeDt);
      this.mobaLookAheadX = THREE.MathUtils.lerp(this.mobaLookAheadX, 0, relaxAlpha);
      this.mobaLookAheadZ = THREE.MathUtils.lerp(this.mobaLookAheadZ, 0, relaxAlpha);
      return;
    }

    const nx = worldMoveX / len;
    const nz = worldMoveZ / len;
    const aheadAlpha = 1 - Math.exp(-2.0 * safeDt);
    this.mobaLookAheadX = THREE.MathUtils.lerp(this.mobaLookAheadX, nx * 0.95, aheadAlpha);
    this.mobaLookAheadZ = THREE.MathUtils.lerp(this.mobaLookAheadZ, nz * 0.95, aheadAlpha);

    if (this.mobaManualOrbitCooldown <= 0) {
      // Camera looks along (-sin(yaw), -cos(yaw)); drift gently behind movement without dizzying spins
      const targetYawDeg = THREE.MathUtils.radToDeg(Math.atan2(-nx, -nz));
      const deltaDeg = ((targetYawDeg - this.mobaYawDeg + 540) % 360) - 180;
      // Ignore tiny jitter (<8 deg) and abrupt backward kiting reversals (>=115 deg), cap turn speed <=24 deg/s
      if (Math.abs(deltaDeg) >= 8 && Math.abs(deltaDeg) <= 115) {
        const yawAlpha = 1 - Math.exp(-0.75 * safeDt);
        const maxStepDeg = 24 * safeDt;
        const rawStep = deltaDeg * yawAlpha;
        const clampedStep = THREE.MathUtils.clamp(rawStep, -maxStepDeg, maxStepDeg);
        let nextYaw = (this.mobaYawDeg + clampedStep) % 360;
        if (nextYaw > 180) nextYaw -= 360;
        if (nextYaw <= -180) nextYaw += 360;
        this.mobaYawDeg = nextYaw;
      }
    }
  }

  public getMobaCameraHudState(): {
    locked: boolean;
    followHeading: boolean;
    yawDeg: number;
    pitchDeg: number;
    zoomDist: number;
  } {
    return {
      locked: this.mobaCameraLocked,
      followHeading: this.mobaFollowHeading,
      yawDeg: this.mobaYawDeg,
      pitchDeg: this.mobaPitchDeg,
      zoomDist: this.mobaZoomDist,
    };
  }

  private static readonly MOBA_MIN_ZOOM = 9;
  private static readonly MOBA_MAX_ZOOM = 64;

  public setMobaZoom(dist: number): void {
    if (!Number.isFinite(dist)) return;
    this.mobaTargetZoomDist = THREE.MathUtils.clamp(
      dist,
      CameraRig.MOBA_MIN_ZOOM,
      CameraRig.MOBA_MAX_ZOOM
    );
  }

  public adjustMobaZoom(delta: number): void {
    if (!Number.isFinite(delta)) return;
    this.mobaTargetZoomDist = THREE.MathUtils.clamp(
      this.mobaTargetZoomDist + delta,
      CameraRig.MOBA_MIN_ZOOM,
      CameraRig.MOBA_MAX_ZOOM
    );
  }

  /** While a river boss is fighting close by, the camera steps back a little. */
  public setMobaBossNear(near: boolean): void {
    this.mobaBossNear = near;
  }

  public updateMobaCamera(
    dt: number,
    heroPos: THREE.Vector3,
    spaceLocked: boolean,
    peekTarget: { x: number; z: number } | null
  ): void {
    const safeDt = dt > 0 ? Math.min(0.1, dt) : 0;
    this.shakeClock += safeDt;

    // Ensure far clip plane covers the full 240x240 Rift + sky dome even at max 64m zoom-out
    if (this.camera.far < 1200) {
      this.camera.far = 1200;
      this.camera.updateProjectionMatrix();
    }

    if (this.freeCameraEnabled && this.orbitControls) {
      this.orbitControls.update(dt);
      this.orbitControls.getPosition(this.currentPos);
      this.orbitControls.getTarget(this.currentLook);
      return;
    }

    if (!Number.isFinite(this.mobaTargetZoomDist)) this.mobaTargetZoomDist = 25;
    if (!Number.isFinite(this.mobaZoomDist)) this.mobaZoomDist = this.mobaTargetZoomDist;

    if (dt >= 0.5) {
      this.mobaZoomDist = this.mobaTargetZoomDist;
    } else if (safeDt > 0) {
      const zoomAlpha = 1 - Math.exp(-12 * safeDt);
      this.mobaZoomDist = THREE.MathUtils.lerp(
        this.mobaZoomDist,
        this.mobaTargetZoomDist,
        zoomAlpha
      );
    }
    this.mobaZoomDist = THREE.MathUtils.clamp(
      this.mobaZoomDist,
      CameraRig.MOBA_MIN_ZOOM,
      CameraRig.MOBA_MAX_ZOOM
    );

    this.mobaBossEase = dt >= 0.5 ? 0 : THREE.MathUtils.damp(this.mobaBossEase, this.mobaBossNear ? 1 : 0, 2.4, safeDt);
    // Players who already zoomed out far keep their view.
    this.mobaWideEase = dt >= 0.5 ? this.mobaWide : THREE.MathUtils.damp(this.mobaWideEase, this.mobaWide, 5, safeDt);
    const viewDist = this.mobaZoomDist + this.mobaBossEase * THREE.MathUtils.clamp((40 - this.mobaZoomDist) * 0.4, 0, 6) + this.mobaWideEase * THREE.MathUtils.clamp((44 - this.mobaZoomDist) / 19, 0, 1);

    const safeHeroX = Number.isFinite(heroPos.x) ? THREE.MathUtils.clamp(heroPos.x, -125, 125) : 0;
    const safeHeroY = Number.isFinite(heroPos.y) ? THREE.MathUtils.clamp(heroPos.y, -5, 40) : 0;
    const safeHeroZ = Number.isFinite(heroPos.z) ? THREE.MathUtils.clamp(heroPos.z, -125, 125) : 0;

    const validPeek =
      peekTarget && Number.isFinite(peekTarget.x) && Number.isFinite(peekTarget.z)
        ? peekTarget
        : null;

    if (this.mobaCameraLocked && !validPeek) {
      this.mobaFreePanX = safeHeroX;
      this.mobaFreePanZ = safeHeroZ;
    }
    if (!Number.isFinite(this.mobaFreePanX)) this.mobaFreePanX = safeHeroX;
    if (!Number.isFinite(this.mobaFreePanZ)) this.mobaFreePanZ = safeHeroZ;

    const followHero = this.mobaCameraLocked && spaceLocked && !validPeek;
    const lookAheadX = followHero && this.mobaFollowHeading ? this.mobaLookAheadX : 0;
    const lookAheadZ = followHero && this.mobaFollowHeading ? this.mobaLookAheadZ : 0;
    const focusX = validPeek ? validPeek.x : followHero ? safeHeroX + lookAheadX : this.mobaFreePanX;
    const focusY = validPeek ? 0 : followHero ? safeHeroY : 0;
    const focusZ = validPeek ? validPeek.z : followHero ? safeHeroZ + lookAheadZ : this.mobaFreePanZ;

    // Close-up dynamic hero framing: as player zooms closer (< 20m), smoothly soften pitch
    // toward 24 deg and lift focus toward hero's chest so character fills frame heroically!
    const closeUpT = THREE.MathUtils.clamp((20 - this.mobaZoomDist) / 11, 0, 1);
    const effectivePitchDeg = THREE.MathUtils.lerp(
      this.mobaPitchDeg,
      Math.min(this.mobaPitchDeg, 24),
      closeUpT * 0.72
    );
    const yawRad = THREE.MathUtils.degToRad(Number.isFinite(this.mobaYawDeg) ? this.mobaYawDeg : 0);
    const pitchRad = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(effectivePitchDeg, 16, 78));
    const horizDist = Math.cos(pitchRad) * viewDist;
    const vertDist = Math.sin(pitchRad) * viewDist;
    const targetHeightBoost =
      1.15 +
      THREE.MathUtils.clamp((34 - effectivePitchDeg) / 16, 0, 1) * 1.05 +
      closeUpT * 0.55;

    _desiredLook.set(focusX, Math.max(0.8, focusY + targetHeightBoost), focusZ);
    _desiredPos.set(
      focusX + Math.sin(yawRad) * horizDist,
      focusY + targetHeightBoost + vertDist,
      focusZ + Math.cos(yawRad) * horizDist
    );
    this.targetFov = THREE.MathUtils.lerp(46, 50, THREE.MathUtils.clamp((this.mobaZoomDist - 36) / 28, 0, 1));

    const hasBadCurrent =
      !Number.isFinite(this.currentPos.x) ||
      !Number.isFinite(this.currentPos.y) ||
      !Number.isFinite(this.currentPos.z) ||
      !Number.isFinite(this.currentLook.x) ||
      !Number.isFinite(this.currentLook.y) ||
      !Number.isFinite(this.currentLook.z);

    if (dt >= 0.5 || hasBadCurrent) {
      this.currentPos.copy(_desiredPos);
      this.currentLook.copy(_desiredLook);
      this.fovState.fov = this.targetFov;
      clearDampState(this.currentPos);
      clearDampState(this.currentLook);
    } else if (safeDt > 0) {
      const posAlpha = 1 - Math.exp(-15 * safeDt);
      this.currentPos.lerp(_desiredPos, posAlpha);
      const lookAlpha = 1 - Math.exp(-20 * safeDt);
      this.currentLook.lerp(_desiredLook, lookAlpha);
      const fovAlpha = 1 - Math.exp(-10 * safeDt);
      this.fovState.fov = THREE.MathUtils.lerp(this.fovState.fov, this.targetFov, fovAlpha);
    }
    sanitizeVec3(this.currentPos, _desiredPos.x, _desiredPos.y, _desiredPos.z, 260);
    sanitizeVec3(this.currentLook, _desiredLook.x, _desiredLook.y, _desiredLook.z, 160);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);

    if (dt >= 0.5) {
      this.impactFovKick = 0;
      this.impactRollRad = 0;
    } else if (safeDt > 0) {
      this.impactFovKick *= Math.exp(-13.5 * safeDt);
      this.impactRollRad *= Math.exp(-16.0 * safeDt);
      if (Math.abs(this.impactFovKick) < 0.0001) this.impactFovKick = 0;
      if (Math.abs(this.impactRollRad) < 0.00001) this.impactRollRad = 0;
    }
    this.stepImpactFeel(safeDt, dt >= 0.5);
    if (this.kickActive) this.camera.position.add(this.kickOffset);

    if (Math.abs(this.impactRollRad) > 0.00001) {
      _shakeEuler.set(0, 0, this.impactRollRad, 'YXZ');
      _shakeQuat.setFromEuler(_shakeEuler);
      this.camera.quaternion.multiply(_shakeQuat);
    }

    this.trauma = Math.max(0, this.trauma - safeDt * 3.2);
    const shake = this.trauma * this.trauma;
    if (shake > 0.0001) {
      const sc = this.shakeClock;
      const tx = this.sampleShakeNoise(sc, 1.37, 13.5) * 0.92 * shake;
      const ty = this.sampleShakeNoise(sc, 14.83, 15.2) * 0.72 * shake;
      const tz = this.sampleShakeNoise(sc, 29.41, 12.1) * 0.52 * shake;
      _camRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
      _camUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
      _camForward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
      this.camera.position
        .addScaledVector(_camRight, tx)
        .addScaledVector(_camUp, ty)
        .addScaledVector(_camForward, tz);
    }

    const effectiveFov = this.composeImpactFov(this.fovState.fov);
    if (Math.abs(this.camera.fov - effectiveFov) > 0.0005) {
      this.camera.fov = effectiveFov;
      this.camera.updateProjectionMatrix();
    }
  }

  public updateInspectionStudio(
    dt: number,
    targetPos: THREE.Vector3,
    modelScale: number,
    viewportW: number,
    viewportH: number,
    bounds?: InspectionStudioBounds
  ): void {
    const fovDeg = 36;
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
    const aspect = viewportH > 0 ? viewportW / viewportH : 16 / 9;

    const fallbackScale = Math.max(0.85, Math.min(3.5, modelScale));
    const worldH = bounds ? Math.max(1.4, bounds.height) : 2.95 * fallbackScale;
    const worldW = bounds ? Math.max(1.0, bounds.width) : worldH * 0.62;
    const worldD = bounds ? Math.max(0.8, bounds.depth) : worldH * 0.48;
    const midY = bounds?.centerY ?? worldH * 0.5;

    // Fit full 3D bounding box (height, wingspan width, & snout/tail depth) inside the left 42% viewport pane
    const horizHalfSpan = Math.max(worldW * 0.52, worldD * 0.44);
    const frontDepth = Math.min(worldD * 0.42, Math.max(worldW, worldD) * 0.42);
    const frame = inspectionFrame(viewportW, viewportH, this.inspectionArea);
    const usableHalfHFrac = frame.heightFrac;
    const distVert = (worldH * 0.5) / (usableHalfHFrac * tanHalfFov) + frontDepth * 0.32;
    const paneHalfWFrac = frame.widthFrac;
    // (a measured area is trusted as it is; the guess for a whole screen has a lower limit)
    const availHalfWPerUnit = Math.max(this.inspectionArea ? 0.03 : 0.14, paneHalfWFrac * aspect * tanHalfFov);
    const distHoriz = horizHalfSpan / availHalfWPerUnit + frontDepth * 0.52;

    const baseDist = THREE.MathUtils.clamp(Math.max(distVert, distHoriz), 5.4, 88);
    const zoomNorm = THREE.MathUtils.clamp((this.inspectionZoom - 0.45) / (2.4 - 0.45), 0, 1);
    const dist = baseDist * this.inspectionZoom;
    const lookY =
      targetPos.y + THREE.MathUtils.lerp(midY + worldH * 0.05, midY - worldH * 0.02, zoomNorm);
    const wideFactor = THREE.MathUtils.clamp(
      (Math.max(worldW, worldD) / Math.max(1, worldH) - 1.0) * 0.8,
      0,
      1
    );
    const camLift = THREE.MathUtils.lerp(0.14 * (worldH / 3.0), dist * 0.1, wideFactor);
    const camY = lookY + camLift;

    _desiredLook.set(targetPos.x, lookY, targetPos.z);
    _desiredPos.set(targetPos.x, camY, targetPos.z + dist);

    if (dt >= 0.5) {
      this.currentPos.copy(_desiredPos);
      this.currentLook.copy(_desiredLook);
      this.fovState.fov = fovDeg;
      clearDampState(this.currentPos);
      clearDampState(this.currentLook);
      clearDampState(this.fovState);
    } else if (dt > 0) {
      const safeDt = Math.min(0.1, dt);
      damp3(this.currentPos, _desiredPos, 0.18, safeDt, Infinity, undefined, 0.0005);
      damp3(this.currentLook, _desiredLook, 0.16, safeDt, Infinity, undefined, 0.0005);
      damp(this.fovState, 'fov', fovDeg, 0.2, safeDt, Infinity, undefined, 0.005);
    }
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);

    let projDirty = false;
    if (Math.abs(this.camera.fov - this.fovState.fov) > 0.0005) {
      this.camera.fov = this.fovState.fov;
      projDirty = true;
    }
    if (projDirty) {
      this.camera.updateProjectionMatrix();
    }
    this.setInspectionViewOffset(true, viewportW, viewportH);
  }

  public setFreeCamera(enabled: boolean, domElement?: HTMLElement): void {
    this.freeCameraEnabled = enabled;
    if (enabled && domElement) {
      if (!this.orbitControls) {
        this.orbitControls = new CameraControls(this.camera, domElement);
        this.orbitControls.smoothTime = 0.16;
        this.orbitControls.draggingSmoothTime = 0.08;
        this.orbitControls.minDistance = 2.2;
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
      clearDampState(this.currentPos);
      clearDampState(this.currentLook);
      this.orbitControls.enabled = false;
    }
  }

  private traumaScale = 1.0;

  public setTraumaScale(v: number): void {
    this.traumaScale = THREE.MathUtils.clamp(v, 0, 1.5);
  }

  /** How many hard blows the camera has just taken; every further one of a flurry shakes it less. */
  private blowHeat = 0;

  /** Share of its shake a blow still gets. Only the first of a flurry hits the camera in full. */
  private takeBlow(): number {
    const share = 1 / (1 + 1.6 * this.blowHeat);
    this.blowHeat = Math.min(3, this.blowHeat + 1);
    return share;
  }

  public addTrauma(amount: number): void {
    // Shakes used to add up: a skill of four hits shook the picture some thirty times in a second.
    if (!this.mobaCameraMode && amount >= 0.2) {
      this.shakeOnce(amount * this.takeBlow());
      return;
    }
    this.shakeOnce(amount);
  }

  private shakeOnce(amount: number): void {
    if (amount >= 0.24 && this.traumaScale > 0) {
      const maxKick = this.mobaCameraMode ? 1.8 : 4.6;
      const kickScale = this.mobaCameraMode ? 2.4 : 4.5;
      const punch = -Math.min(maxKick, amount * kickScale * this.traumaScale);
      this.impactFovKick = THREE.MathUtils.clamp(Math.min(this.impactFovKick, punch), -4.6, 0);
      this.impactRollSign *= -1;
      this.impactRollRad = THREE.MathUtils.clamp(
        this.impactRollSign * amount * (this.mobaCameraMode ? 0.012 : 0.036) * this.traumaScale,
        -0.026,
        0.026
      );
    }
    if (this.mobaCameraMode) {
      this.trauma = Math.min(0.36, this.trauma + amount * 0.55 * this.traumaScale);
      return;
    }
    const add = amount * this.traumaScale;
    // What still shakes is topped up, not stacked.
    this.trauma = Math.min(1, Math.max(this.trauma, add) + Math.min(this.trauma, add) * 0.25);
  }

  // ── Impact feel: directional kick, FOV punch, short burst shake (all scaled by the Camera Shake slider) ──
  private readonly kickOffset = new THREE.Vector3();
  private readonly kickVel = new THREE.Vector3();
  private kickActive = false;
  private fovPunchAmt = 0;
  private fovPunchT = 0;
  private fovPunchHold = 0.06;
  private fovPunchRelease = 0.3;
  private shakeBurst = 0;
  private shakeBurstDecay = 4;

  /**
   * Spring kick along a world-space hit direction (attacker → defender). The direction is re-expressed in
   * camera space so it always reads on screen: lateral/vertical parts in full, the dolly part damped.
   */
  public kickDirectional(dirX: number, dirY: number, dirZ: number, peakMeters: number): void {
    if (this.blowHeat > 1) peakMeters /= this.blowHeat;
    if (!(peakMeters > 0) || this.traumaScale <= 0 || this.freeCameraEnabled) return;
    const len = Math.hypot(dirX, dirY, dirZ);
    if (!(len > 1e-4)) return;
    const dx = dirX / len;
    const dy = dirY / len;
    const dz = dirZ / len;
    _camRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    _camUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
    _camForward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const r = dx * _camRight.x + dy * _camRight.y + dz * _camRight.z;
    let u = dx * _camUp.x + dy * _camUp.y + dz * _camUp.z;
    const f = dx * _camForward.x + dy * _camForward.y + dz * _camForward.z;
    // A blow straight along the view axis still lands with a downward "thud".
    const screenPart = Math.hypot(r, u);
    if (screenPart < 0.55) u -= 0.55 - screenPart;
    _kickDir.set(0, 0, 0)
      .addScaledVector(_camRight, r)
      .addScaledVector(_camUp, u)
      .addScaledVector(_camForward, f * 0.35);
    const kLen = _kickDir.length();
    if (!(kLen > 1e-4)) return;
    const peak = Math.min(this.mobaCameraMode ? 0.2 : 0.6, peakMeters * Math.min(1.25, this.traumaScale));
    this.kickVel.addScaledVector(_kickDir, (peak * KICK_IMPULSE_PER_M) / kLen);
    this.kickActive = true;
  }

  /** Zoom in by `fraction` of the FOV (0.04 ≈ 4%), hold through the hit-stop, ease back out. */
  public punchFov(fraction: number, holdSec = 0.06, releaseSec = 0.3): void {
    if (!(fraction > 0) || this.traumaScale <= 0) return;
    const amt = Math.min(this.mobaCameraMode ? 0.02 : 0.05, fraction * Math.min(1, this.traumaScale));
    const current = this.fovPunchAmt * fovPunchEnvelope(this.fovPunchT, 0.045, this.fovPunchHold, this.fovPunchRelease);
    if (amt <= current) return;
    this.fovPunchAmt = amt;
    this.fovPunchT = 0;
    this.fovPunchHold = Math.max(0, holdSec);
    this.fovPunchRelease = Math.max(0.05, releaseSec);
  }

  /** Strong but short high-frequency translational burst (ultimates/finishers); mostly no rotation. */
  public addShakeBurst(amount: number, durationSec = 0.26): void {
    if (!(amount > 0) || this.traumaScale <= 0 || this.mobaCameraMode) return;
    const a = Math.min(1, amount * Math.min(1.25, this.traumaScale));
    if (a <= this.shakeBurst) return;
    this.shakeBurst = a;
    this.shakeBurstDecay = 1 / Math.max(0.08, durationSec);
  }

  private stepImpactFeel(safeDt: number, hardReset: boolean): void {
    this.blowHeat = hardReset ? 0 : Math.max(0, this.blowHeat - safeDt * 1.5);
    if (hardReset) {
      this.kickOffset.set(0, 0, 0);
      this.kickVel.set(0, 0, 0);
      this.kickActive = false;
      this.fovPunchAmt = 0;
      this.shakeBurst = 0;
      return;
    }
    if (this.kickActive && safeDt > 0) {
      const c = dampedSpringCoeffs(safeDt, KICK_OMEGA, KICK_ZETA, _kickCoeffs);
      const o = this.kickOffset;
      const v = this.kickVel;
      const ox = o.x, oy = o.y, oz = o.z;
      o.set(c.xx * ox + c.xv * v.x, c.xx * oy + c.xv * v.y, c.xx * oz + c.xv * v.z);
      v.set(c.vx * ox + c.vv * v.x, c.vx * oy + c.vv * v.y, c.vx * oz + c.vv * v.z);
      const cap = this.mobaCameraMode ? 0.24 : 0.65;
      const ol = o.length();
      if (ol > cap) {
        o.multiplyScalar(cap / ol);
        v.multiplyScalar(cap / ol);
      }
      if (ol < 0.0004 && v.lengthSq() < 1e-6) {
        o.set(0, 0, 0);
        v.set(0, 0, 0);
        this.kickActive = false;
      }
    }
    if (this.fovPunchAmt > 0) {
      this.fovPunchT += safeDt;
      if (this.fovPunchT >= 0.045 + this.fovPunchHold + this.fovPunchRelease) this.fovPunchAmt = 0;
    }
  }

  /** Base FOV with the impact kick and the ultimate punch, capped so the zoom never exceeds ~14%. */
  private composeImpactFov(baseFov: number): number {
    const punch =
      this.fovPunchAmt > 0
        ? this.fovPunchAmt * fovPunchEnvelope(this.fovPunchT, 0.045, this.fovPunchHold, this.fovPunchRelease)
        : 0;
    return Math.max(28, baseFov * 0.86, baseFov * (1 - punch) + this.impactFovKick);
  }

  public triggerCinematicZoom(
    targetPos: THREE.Vector3,
    facingYaw: number,
    durationSec: number,
    distance = 5.4
  ): void {
    this.cinematicTimer = Math.max(this.cinematicTimer, durationSec);
    this.cinematicTarget.copy(targetPos);
    this.cinematicTarget.y += 1.85;
    const angle = facingYaw + 0.42;
    this.cinematicOffset.set(
      Math.sin(angle) * distance,
      1.52,
      Math.cos(angle) * distance
    );
    this.targetFov = 38;
  }

  /** The camera is close to a fighter who awakens. */
  public get awakeningShot(): boolean {
    return this.gsapAwaken.active;
  }

  /**
   * Jump Force `[E]` Awakening Cutscene powered by `gsap`:
   * Orbits 150 degrees around the awakening fighter from a dramatic low hero angle (`1.1s`)!
   */
  public triggerGsapAwakeningOrbit(
    casterPos: THREE.Vector3,
    facingYaw: number,
    durationSec = 1.1,
    casterHeight = 3.2
  ): void {
    this.awakenTimeline?.kill();
    const giantExcess = Math.max(0, casterHeight - 3.6);
    this.gsapAwaken.active = true;
    this.gsapAwaken.casterPos.copy(casterPos);
    this.gsapAwaken.orbitRad = facingYaw - 0.85;
    this.gsapAwaken.dist = 5.7 + giantExcess * 1.45;
    this.gsapAwaken.height = 1.35 + giantExcess * 0.42;
    this.gsapAwaken.lookLift = giantExcess * 0.46;
    this.gsapAwaken.fov = Math.min(44, 37 + giantExcess * 1.2);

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
          dist: 7.3 + giantExcess * 1.75,
          height: 2.25 + giantExcess * 0.56,
          duration: durationSec,
          ease: 'power2.inOut',
        },
        0
      )
      .to(
        this.gsapAwaken,
        {
          fov: Math.min(52, 45 + giantExcess * 0.9),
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
    durationSec = 2.6,
    style: UltimateCameraStyle = 'standard',
    casterHeight = 3.2
  ): void {
    this.ultSeq.active = true;
    this.ultSeq.elapsed = 0;
    this.ultSeq.duration = durationSec;
    this.ultSeq.casterPos.copy(casterPos);
    this.ultSeq.victimPos.copy(victimPos);
    this.ultSeq.casterYaw = casterYaw;
    this.ultSeq.style = style;
    this.ultSeq.casterHeight = Math.max(3.0, casterHeight);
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
    this.tacticalPeekTarget = null;
    this.trauma = 0;
    this.stepImpactFeel(0, true);
    this.targetFov = 48;
    clearDampState(this.currentPos);
    clearDampState(this.currentLook);
    clearDampState(this.fovState);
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
    focusSlot: 1 | 2,
    maxFighterHeight = 3.2
  ): void {
    const focus = focusSlot === 1 ? p1Pos : p2Pos;
    const midX = (p1Pos.x + p2Pos.x) * 0.5;
    const midZ = (p1Pos.z + p2Pos.z) * 0.5;
    const orbit = Math.sin(elapsed * 0.32) * 0.24;
    const giantExcess = Math.max(0, maxFighterHeight - 6.0);

    _desiredLook.set(
      THREE.MathUtils.lerp(midX, focus.x, 0.28),
      1.78 + giantExcess * 0.16,
      THREE.MathUtils.lerp(midZ, focus.z, 0.28)
    );
    const orbitRadius = (7.65 + giantExcess * 0.85) * this.titleZoom;
    _desiredPos.set(
      _desiredLook.x + Math.sin(orbit) * orbitRadius,
      2.38 + giantExcess * 0.22 + Math.sin(elapsed * 0.5) * 0.12,
      _desiredLook.z + Math.cos(orbit) * orbitRadius
    );

    if (dt >= 0.5) {
      this.currentPos.copy(_desiredPos);
      this.currentLook.copy(_desiredLook);
      this.fovState.fov = 39;
      clearDampState(this.currentPos);
      clearDampState(this.currentLook);
      clearDampState(this.fovState);
    } else if (dt > 0) {
      const safeDt = Math.min(0.1, dt);
      damp3(this.currentPos, _desiredPos, 0.32, safeDt, Infinity, undefined, 0.0005);
      damp3(this.currentLook, _desiredLook, 0.28, safeDt, Infinity, undefined, 0.0005);
      damp(this.fovState, 'fov', 39, 0.26, safeDt, Infinity, undefined, 0.005);
    }
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);

    if (Math.abs(this.camera.fov - this.fovState.fov) > 0.0005) {
      this.camera.fov = this.fovState.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  /**
   * Two-octave coherent simplex-noise sampler for organic, non-repetitive 6-DOF trauma shake.
   */
  private sampleShakeNoise(t: number, seed: number, baseFreq: number): number {
    return (
      this.noise2D(t * baseFreq, seed) * 0.68 +
      this.noise2D(t * (baseFreq * 2.17), seed + 31.7) * 0.32
    );
  }

  /**
   * Dynamic Anime Arena Camera + 3-Stage Ultimate Director + Free Orbit Camera (`camera-controls`).
   */
  /**
   * A phone held upright shows so little to the sides that two fighters a few steps apart would both stand
   * outside the picture. Step back and open the lens until both fit; when they are too far apart for that,
   * come closer again and stay with the player's own hero (`mine`). Wide screens are left as they are.
   */
  private fitNarrowScreen(mine: THREE.Vector3, other: THREE.Vector3, farthest: number, margin: number): void {
    const aspect = this.camera.aspect;
    if (!(aspect < 1.25)) return;
    this.targetFov = Math.max(this.targetFov, THREE.MathUtils.lerp(46, 58, Math.min(1, (1.25 - aspect) / 0.6)));
    const perMeter = Math.tan(THREE.MathUtils.degToRad(this.targetFov) / 2) * aspect;
    _fitDir.subVectors(_desiredPos, _desiredLook);
    const depth = _fitDir.length();
    const flat = Math.hypot(_fitDir.x, _fitDir.z);
    if (!(depth > 0.1) || !(flat > 0.1)) return;
    // The camera's right, on the ground.
    const rx = _fitDir.z / flat;
    const rz = -_fitDir.x / flat;
    const a = (mine.x - _desiredLook.x) * rx + (mine.z - _desiredLook.z) * rz;
    const b = (other.x - _desiredLook.x) * rx + (other.z - _desiredLook.z) * rz;
    // Who stands nearer to the camera than the point it looks at has less room to the sides.
    const nearA = ((mine.x - _desiredLook.x) * _fitDir.x + (mine.z - _desiredLook.z) * _fitDir.z) / depth;
    const nearB = ((other.x - _desiredLook.x) * _fitDir.x + (other.z - _desiredLook.z) * _fitDir.z) / depth;
    const needMine = (Math.abs(a) + margin) / perMeter + nearA;
    const needOther = (Math.abs(b) + margin) / perMeter + nearB;
    const limit = Math.max(depth, farthest);
    const giveUp = THREE.MathUtils.smoothstep(needOther, limit, limit * 1.4);
    const want = THREE.MathUtils.clamp(
      THREE.MathUtils.lerp(Math.max(needMine, needOther), Math.min(needMine, depth * 1.15), giveUp),
      depth,
      limit
    );
    _desiredPos.copy(_desiredLook).addScaledVector(_fitDir, want / depth);
    const over = Math.max(0, Math.abs(a) - Math.max(0, (want - nearA) * perMeter - margin), Math.abs(a) * 0.6 * giveUp);
    if (over > 0) {
      const shift = Math.sign(a) * over;
      _desiredLook.x += rx * shift;
      _desiredLook.z += rz * shift;
      _desiredPos.x += rx * shift;
      _desiredPos.z += rz * shift;
    }
  }

  /** Two people on one screen: both fighters count the same, so the picture never leaves one of them. */
  public setSharedScreen(shared: boolean): void {
    this.sharedScreen = shared;
  }

  /**
   * On the wide maps the two sides can stand half a map apart. From about 15 m on the picture stays with the
   * player's own hero instead of moving away until nobody can be recognised: moves _mid, returns how far (0..1).
   */
  private leanToOwnHero(mine: THREE.Vector3, other: THREE.Vector3, giantExcess: number): number {
    if (this.sharedScreen) return 0;
    const dx = other.x - mine.x;
    const dz = other.z - mine.z;
    const apart = Math.hypot(dx, dz);
    const share = THREE.MathUtils.smoothstep(apart, 15 + giantExcess * 1.5, 32 + giantExcess * 2);
    if (share <= 0) return 0;
    const reach = (5.5 + giantExcess * 0.6) * Math.min(1, this.camera.aspect / 1.25);
    const ahead = Math.min(apart * 0.5, reach) / apart;
    _mid.x = THREE.MathUtils.lerp(_mid.x, mine.x + dx * ahead, share);
    _mid.y = THREE.MathUtils.lerp(_mid.y, mine.y, share);
    _mid.z = THREE.MathUtils.lerp(_mid.z, mine.z + dz * ahead, share);
    return share;
  }

  /** Whatever the framing above came to: the player's own hero stays off the edges and above the buttons. */
  private keepInside(hero: THREE.Vector3): void {
    _fitDir.subVectors(_desiredLook, _desiredPos).normalize();
    const flat = Math.hypot(_fitDir.x, _fitDir.z);
    if (!(flat > 0.1)) return;
    const half = Math.tan(THREE.MathUtils.degToRad(this.targetFov) / 2);
    const fx = _fitDir.x / flat;
    const fz = _fitDir.z / flat;
    const dx = hero.x - _desiredPos.x;
    const dy = hero.y + 1.2 - _desiredPos.y;
    const dz = hero.z - _desiredPos.z;
    // Up of the picture = (-fx * sin, flat, -fz * sin) with sin = _fitDir.y (negative when looking down).
    const depth = dx * _fitDir.x + dy * _fitDir.y + dz * _fitDir.z;
    const up = -(dx * fx + dz * fz) * _fitDir.y + dy * flat;
    // Too low: step back over the ground.
    const low = up + 0.5 * half * depth;
    const back = low < 0 ? -low / Math.max(0.15, -_fitDir.y + 0.5 * half * flat) : 0;
    // Too far to one side: slide along.
    const side = dz * fx - dx * fz;
    const room = 0.7 * half * this.camera.aspect * (depth + back * flat);
    const slide = depth > 0 && Math.abs(side) > room ? Math.sign(side) * (Math.abs(side) - room) : 0;
    const mx = -fx * back - fz * slide;
    const mz = -fz * back + fx * slide;
    _desiredPos.x += mx;
    _desiredPos.z += mz;
    _desiredLook.x += mx;
    _desiredLook.z += mz;
  }

  public updateCombat(
    dt: number,
    p1Pos: THREE.Vector3,
    p2Pos: THREE.Vector3,
    hakiClashActive: boolean,
    liveCasterPos?: THREE.Vector3,
    liveVictimPos?: THREE.Vector3,
    maxFighterHeight = 3.2
  ): void {
    const safeDt = dt > 0 ? Math.min(0.1, dt) : 0;
    this.shakeClock += safeDt;

    if (this.freeCameraEnabled && this.orbitControls) {
      this.orbitControls.update(dt);
      this.orbitControls.getPosition(this.currentPos);
      this.orbitControls.getTarget(this.currentLook);
      return;
    }

    let posSmoothTime = 0.21;
    let lookSmoothTime = 0.15;
    const giantExcess = Math.max(0, maxFighterHeight - 6.0);

    if (this.ultSeq.active) {
      this.ultSeq.elapsed += safeDt;
      if (liveCasterPos) this.ultSeq.casterPos.copy(liveCasterPos);
      if (liveVictimPos && this.ultSeq.style !== 'triple_union_showcase') this.ultSeq.victimPos.copy(liveVictimPos);

      const t = this.ultSeq.elapsed;
      const dur = Math.max(0.5, this.ultSeq.duration);
      const ultGiantExcess = Math.max(0, Math.max(this.ultSeq.casterHeight, maxFighterHeight) - 4.0);

      if (t >= dur) {
        this.ultSeq.active = false;
        this.targetFov = 46;
      } else if (this.ultSeq.style === 'sky_colossus' || this.ultSeq.casterPos.y > 4.5) {
        // Sky-Soaring Colossus Framing (Luffy Gear 5 Bajrang Gun at y~11.5m + 8.5m Island Fist / 10.6m Loki Dragon):
        if (t < 0.58) {
          const u = t / 0.58;
          const orbitAngle = this.ultSeq.casterYaw + 0.72 - u * 0.45;
          const dist = 13.5 + u * 6.0 + ultGiantExcess * 1.15;
          _desiredLook.set(
            THREE.MathUtils.lerp(this.ultSeq.casterPos.x, this.ultSeq.victimPos.x, 0.25),
            Math.max(3.4, this.ultSeq.casterPos.y * 0.74 + 2.6 + ultGiantExcess * 0.25),
            THREE.MathUtils.lerp(this.ultSeq.casterPos.z, this.ultSeq.victimPos.z, 0.25)
          );
          _desiredPos.set(
            _desiredLook.x + Math.sin(orbitAngle) * dist,
            Math.max(3.4, 3.2 + u * 4.6 + this.ultSeq.casterPos.y * 0.28 + ultGiantExcess * 0.28),
            _desiredLook.z + Math.cos(orbitAngle) * dist
          );
          this.targetFov = 51;
          posSmoothTime = 0.14;
          lookSmoothTime = 0.11;
        } else if (t < 1.72) {
          const u = (t - 0.58) / 1.14;
          _mid.lerpVectors(this.ultSeq.casterPos, this.ultSeq.victimPos, 0.58);
          const sideAngle = this.ultSeq.casterYaw + 1.08 + u * 0.24;
          const dist = 21.5 + u * 4.2 + ultGiantExcess * 0.85;
          _desiredLook.set(
            _mid.x,
            Math.max(2.6, THREE.MathUtils.lerp(6.2, 2.8, Math.min(1, u * 1.35)) + ultGiantExcess * 0.22),
            _mid.z
          );
          _desiredPos.set(
            _mid.x + Math.sin(sideAngle) * dist,
            9.4 + u * 2.1 + ultGiantExcess * 0.28,
            _mid.z + Math.cos(sideAngle) * dist
          );
          this.targetFov = 54;
          posSmoothTime = 0.16;
          lookSmoothTime = 0.12;
        } else {
          _mid.addVectors(p1Pos, p2Pos).multiplyScalar(0.5);
          _desiredLook.set(_mid.x, Math.max(2.1, _mid.y + 1.9 + ultGiantExcess * 0.25), _mid.z);
          _desiredPos.set(_mid.x, 10.6 + ultGiantExcess * 0.35, _mid.z + 25.2 + ultGiantExcess * 0.95);
          this.targetFov = 53;
          posSmoothTime = 0.22;
          lookSmoothTime = 0.16;
        }
      } else if (this.ultSeq.style === 'wide_cataclysm') {
        // Long-Range Giant Wave & 20m+ Island Cataclysm Framing (Kaido 8.2m/9.2m Dragon Bolo Breath, Big Mom, Quakes):
        if (t < 0.62) {
          const u = t / 0.62;
          const orbitAngle = this.ultSeq.casterYaw + 0.58 - u * 0.65;
          const dist = 6.6 + u * 2.6 + ultGiantExcess * 1.45;
          _desiredLook.set(
            this.ultSeq.casterPos.x,
            Math.max(2.0, this.ultSeq.casterPos.y + 2.35 + ultGiantExcess * 0.46),
            this.ultSeq.casterPos.z
          );
          _desiredPos.set(
            this.ultSeq.casterPos.x + Math.sin(orbitAngle) * dist,
            Math.max(1.8, this.ultSeq.casterPos.y + 1.85 + u * 1.1 + ultGiantExcess * 0.42),
            this.ultSeq.casterPos.z + Math.cos(orbitAngle) * dist
          );
          this.targetFov = Math.min(48, 41 + ultGiantExcess * 0.9);
          posSmoothTime = 0.13;
          lookSmoothTime = 0.1;
        } else if (t < 1.78) {
          const u = (t - 0.62) / 1.16;
          _mid.lerpVectors(this.ultSeq.casterPos, this.ultSeq.victimPos, 0.54);
          const sideAngle = this.ultSeq.casterYaw + 1.16 + u * 0.22;
          const dist = 15.8 + u * 6.2 + ultGiantExcess * 1.05;
          _desiredLook.set(_mid.x, Math.max(2.0, _mid.y + 2.1 + ultGiantExcess * 0.34), _mid.z);
          _desiredPos.set(
            _mid.x + Math.sin(sideAngle) * dist,
            Math.max(5.8, _mid.y + 6.4 + u * 2.4 + ultGiantExcess * 0.35),
            _mid.z + Math.cos(sideAngle) * dist
          );
          this.targetFov = 51;
          posSmoothTime = 0.16;
          lookSmoothTime = 0.12;
        } else {
          _mid.addVectors(p1Pos, p2Pos).multiplyScalar(0.5);
          _desiredLook.set(_mid.x, Math.max(1.9, _mid.y + 1.9 + ultGiantExcess * 0.32), _mid.z);
          _desiredPos.set(_mid.x, 9.8 + ultGiantExcess * 0.35, _mid.z + 24.2 + ultGiantExcess * 1.05);
          this.targetFov = 52;
          posSmoothTime = 0.23;
          lookSmoothTime = 0.17;
        }
      } else if (this.ultSeq.style === 'triple_union_showcase') {
        const { casterPos: us, victimPos: aim, casterYaw } = this.ultSeq, apart = Math.hypot(aim.x - us.x, aim.z - us.z);
        if (t < 1.7) {
          // Act 1: the heroes side by side from the front, each in a light of its own.
          const u = t / 1.7, angle = casterYaw + 0.24 - u * 0.48, dist = 9.2 + u * 1.6 + ultGiantExcess * 0.95;
          _desiredLook.set(us.x, Math.max(1.9, us.y + 2.05 + ultGiantExcess * 0.35), us.z);
          _desiredPos.set(us.x + Math.sin(angle) * dist, Math.max(2.1, us.y + 2.25 + u * 0.65 + ultGiantExcess * 0.28), us.z + Math.cos(angle) * dist);
          this.targetFov = 48;
          posSmoothTime = 0.14;
          lookSmoothTime = 0.11;
        } else if (t < UNION.first) {
          // Act 2: behind their shoulders, so that the three streams part and fly on beside one another.
          const u = (t - 1.7) / (UNION.first - 1.7), angle = casterYaw + Math.PI + 0.5 - u * 0.16, dist = 13 + 0.12 * apart + ultGiantExcess * 1.1;
          _mid.lerpVectors(us, aim, 0.3 + 0.3 * u);
          _desiredLook.set(_mid.x, Math.max(2.4, us.y + 2.6), _mid.z);
          _desiredPos.set(us.x + Math.sin(angle) * dist, us.y + 7 + u * 2 + ultGiantExcess * 0.5, us.z + Math.cos(angle) * dist);
          this.targetFov = 56;
          posSmoothTime = 0.2;
          lookSmoothTime = 0.14;
        } else {
          // Act 3: far enough to see all of the ground, the sky above it, and the blow that comes out of it.
          const u = Math.min(1, (t - UNION.first) / Math.max(0.4, dur - UNION.first)), angle = casterYaw + Math.PI + 0.74 - u * 0.3, dist = 17.5 + 0.2 * apart + u * 2.5 + ultGiantExcess * 0.9;
          _mid.lerpVectors(us, aim, 0.8);
          _desiredLook.set(_mid.x, aim.y + 5, _mid.z);
          _desiredPos.set(_mid.x + Math.sin(angle) * dist, aim.y + 8 + u * 1.5 + ultGiantExcess * 0.35, _mid.z + Math.cos(angle) * dist);
          this.targetFov = 56;
          posSmoothTime = 0.26;
          lookSmoothTime = 0.18;
        }
      } else if (t < 0.9) {
        // Stage 1: Heroic close-up orbit around the charging caster & Giant Haki Fist!
        const u = t / 0.9;
        const orbitAngle = this.ultSeq.casterYaw + 0.55 - u * 0.72;
        const dist = 5.4 + u * 1.2 + ultGiantExcess * 1.45;
        _desiredLook.set(
          this.ultSeq.casterPos.x,
          Math.max(1.9, this.ultSeq.casterPos.y + 2.35 + ultGiantExcess * 0.46),
          this.ultSeq.casterPos.z
        );
        _desiredPos.set(
          this.ultSeq.casterPos.x + Math.sin(orbitAngle) * dist,
          Math.max(1.4, this.ultSeq.casterPos.y + 1.55 + u * 0.8 + ultGiantExcess * 0.42),
          this.ultSeq.casterPos.z + Math.cos(orbitAngle) * dist
        );
        this.targetFov = Math.min(46, 38 + ultGiantExcess * 1.0);
        posSmoothTime = 0.13;
        lookSmoothTime = 0.1;
      } else if (t < 1.85) {
        // Stage 2: Dramatic impact framing between caster's colossal strike and the victim!
        const u = (t - 0.9) / 0.95;
        _mid.lerpVectors(this.ultSeq.casterPos, this.ultSeq.victimPos, 0.62);
        const sideAngle = this.ultSeq.casterYaw + 1.18 + u * 0.25;
        const dist = 8.8 + u * 2.2 + ultGiantExcess * 1.1;
        _desiredLook.set(_mid.x, Math.max(1.8, _mid.y + 1.9 + ultGiantExcess * 0.34), _mid.z);
        _desiredPos.set(
          _mid.x + Math.sin(sideAngle) * dist,
          Math.max(2.4, _mid.y + 3.1 + ultGiantExcess * 0.35),
          _mid.z + Math.cos(sideAngle) * dist
        );
        this.targetFov = 43;
        posSmoothTime = 0.15;
        lookSmoothTime = 0.12;
      } else {
        // Stage 3: Wide arena pullback showcasing the shockwave ring, ground fissures, and launch!
        _mid.addVectors(p1Pos, p2Pos).multiplyScalar(0.5);
        _desiredLook.set(_mid.x, Math.max(1.8, _mid.y + 1.8 + ultGiantExcess * 0.32), _mid.z);
        _desiredPos.set(_mid.x, 8.8 + ultGiantExcess * 0.35, _mid.z + 20.5 + ultGiantExcess * 1.1);
        this.targetFov = 50;
        posSmoothTime = 0.24;
        lookSmoothTime = 0.18;
      }
    } else if (this.gsapAwaken.active) {
      if (liveCasterPos) {
        this.gsapAwaken.casterPos.copy(liveCasterPos);
      }
      _desiredLook.set(
        this.gsapAwaken.casterPos.x,
        Math.max(1.75, this.gsapAwaken.casterPos.y + 1.95 + this.gsapAwaken.lookLift),
        this.gsapAwaken.casterPos.z
      );
      _desiredPos.set(
        this.gsapAwaken.casterPos.x + Math.sin(this.gsapAwaken.orbitRad) * this.gsapAwaken.dist,
        Math.max(1.15, this.gsapAwaken.casterPos.y + this.gsapAwaken.height),
        this.gsapAwaken.casterPos.z + Math.cos(this.gsapAwaken.orbitRad) * this.gsapAwaken.dist
      );
      this.targetFov = this.gsapAwaken.fov;
      posSmoothTime = 0.085;
      lookSmoothTime = 0.075;
    } else if (this.tacticalPeekTarget) {
      _desiredLook.set(this.tacticalPeekTarget.x, 1.5, this.tacticalPeekTarget.z);
      _desiredPos.set(
        this.tacticalPeekTarget.x,
        22,
        this.tacticalPeekTarget.z + 18
      );
      this.targetFov = 50;
      posSmoothTime = 0.16;
      lookSmoothTime = 0.12;
    } else if (this.cinematicTimer > 0) {
      this.cinematicTimer = Math.max(0, this.cinematicTimer - safeDt);
      _desiredLook.copy(this.cinematicTarget);
      _desiredPos.copy(this.cinematicTarget).add(this.cinematicOffset);
      posSmoothTime = 0.16;
      lookSmoothTime = 0.12;
      if (this.cinematicTimer === 0) {
        this.targetFov = 45;
      }
    } else if (this.introSweepTimer > 0) {
      this.introSweepTimer = Math.max(0, this.introSweepTimer - safeDt);
      const t = this.introSweepTimer / 0.85;
      const activeRadius = getActiveArenaRadius();
      const isWideTactical = this.wideArenaMode || activeRadius > 28;
      const introWideBoost = isWideTactical ? Math.min(8.5, Math.max(0, activeRadius - 22) * 0.36) : 0;
      _mid.addVectors(p1Pos, p2Pos).multiplyScalar(0.5);
      if (isWideTactical) this.leanToOwnHero(p1Pos, p2Pos, giantExcess);
      _desiredLook.set(_mid.x, 1.95 + giantExcess * 0.32, _mid.z);
      _desiredPos.set(
        _mid.x + Math.sin(t * 0.9) * (7.2 + introWideBoost * 0.45),
        4.8 + t * (3.8 + introWideBoost * 0.35) + giantExcess * 0.45,
        _mid.z + 15.2 + introWideBoost + t * 4.8 + giantExcess * 1.25
      );
      this.targetFov = isWideTactical ? 50 : 46;
      this.fitNarrowScreen(p1Pos, p2Pos, 30, 1.5 + giantExcess * 0.5);
      if (!this.sharedScreen) this.keepInside(p1Pos);
      posSmoothTime = 0.22;
      lookSmoothTime = 0.16;
    } else if (hakiClashActive) {
      _mid.addVectors(p1Pos, p2Pos).multiplyScalar(0.5);
      _desiredLook.set(_mid.x, Math.max(1.85, _mid.y + 1.8) + giantExcess * 0.38, _mid.z);
      _desiredPos.set(
        _mid.x,
        _mid.y + 2.85 + giantExcess * 0.45,
        _mid.z + 7.85 + giantExcess * 1.35
      );
      this.targetFov = Math.min(46, 38 + giantExcess * 1.1);
      this.fitNarrowScreen(p1Pos, p2Pos, 26, 1.3 + giantExcess * 0.5);
      posSmoothTime = 0.15;
      lookSmoothTime = 0.11;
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

      const activeRadius = getActiveArenaRadius();
      const isWideTactical = this.wideArenaMode || activeRadius > 28;
      const wideExtra = isWideTactical
        ? THREE.MathUtils.clamp((activeRadius - 28) / 16, 0, 1.25)
        : 0;
      const ownShare = isWideTactical ? this.leanToOwnHero(p1Pos, p2Pos, giantExcess) : 0;
      const framed = THREE.MathUtils.lerp(dist, Math.min(dist, 16 + giantExcess), ownShare);
      const farSpreadFactor = isWideTactical
        ? THREE.MathUtils.smoothstep(framed, 12, 38)
        : 0;

      const maxDist =
        (isWideTactical ? 38.0 + wideExtra * 3.6 : 26.5) + giantExcess * 2.4;
      const maxHeight =
        (isWideTactical ? 17.2 + wideExtra * 2.6 : 12.5) + giantExcess * 0.85;
      const maxFov =
        (isWideTactical ? 58 : 52) + Math.min(3.5, giantExcess * 0.7);
      // Keep close-up duels tight & dramatic even on wide tactical maps; expand smoothly as fighters separate!
      const baseDist = (isWideTactical ? 8.6 : 7.85) + giantExcess * 1.15;
      const minDist = (isWideTactical ? 9.1 : 8.95) + giantExcess * 1.15;
      const distSlope = isWideTactical
        ? THREE.MathUtils.lerp(0.68, 0.8, farSpreadFactor)
        : 0.68;

      const maxAirY = Math.max(p1Pos.y, p2Pos.y);
      const airPullback = Math.max(0, maxAirY - 1.4) * 0.58;
      const tacticalElevation = isWideTactical
        ? farSpreadFactor * (2.6 + wideExtra * 1.4)
        : 0;
      const camDist = THREE.MathUtils.clamp(
        baseDist + framed * distSlope + airPullback,
        minDist,
        maxDist
      );
      const camHeight = THREE.MathUtils.clamp(
        3.25 +
          framed * (isWideTactical ? 0.25 : 0.22) +
          tacticalElevation +
          _mid.y * 0.52 +
          airPullback * 0.28 +
          giantExcess * 0.42,
        3.25,
        maxHeight
      );

      _desiredLook.set(_mid.x, Math.max(1.75, _mid.y + 1.82) + giantExcess * 0.24, _mid.z);
      _desiredPos.set(
        _mid.x + (camDirX / norm) * camDist,
        camHeight,
        _mid.z + (camDirZ / norm) * camDist
      );
      this.targetFov = THREE.MathUtils.clamp(
        41 + framed * (isWideTactical ? 0.31 : 0.28) + Math.min(4.5, giantExcess * 0.85),
        41,
        maxFov
      );
      this.fitNarrowScreen(p1Pos, p2Pos, isWideTactical ? 32 : 27, 1.5 + giantExcess * 0.5);
      if (!this.sharedScreen) this.keepInside(p1Pos);
    }

    // Guard non-finite positions during extreme lag spikes so camera never jumps to black void
    sanitizeVec3(p1Pos, -4, 0, 0, 145);
    sanitizeVec3(p2Pos, 4, 0, 0, 145);
    sanitizeVec3(this.currentPos, 0, 5.2, 13.8, 220);
    sanitizeVec3(this.currentLook, 0, 1.85, 0, 145);

    const hasBadCurrent =
      !Number.isFinite(this.currentPos.x) ||
      !Number.isFinite(this.currentPos.y) ||
      !Number.isFinite(this.currentPos.z) ||
      !Number.isFinite(this.currentLook.x) ||
      !Number.isFinite(this.currentLook.y) ||
      !Number.isFinite(this.currentLook.z);

    // Critically-damped, frame-rate-independent tracking (`maath/easing`)
    if (dt >= 0.5 || hasBadCurrent) {
      this.currentPos.copy(_desiredPos);
      this.currentLook.copy(_desiredLook);
      this.fovState.fov = this.targetFov;
      clearDampState(this.currentPos);
      clearDampState(this.currentLook);
      clearDampState(this.fovState);
    } else if (safeDt > 0) {
      damp3(this.currentPos, _desiredPos, posSmoothTime, safeDt, Infinity, undefined, 0.0005);
      damp3(this.currentLook, _desiredLook, lookSmoothTime, safeDt, Infinity, undefined, 0.0005);
      damp(this.fovState, 'fov', this.targetFov, 0.22, safeDt, Infinity, undefined, 0.005);
    }

    sanitizeVec3(this.currentPos, _desiredPos.x, _desiredPos.y, _desiredPos.z, 220);
    sanitizeVec3(this.currentLook, _desiredLook.x, _desiredLook.y, _desiredLook.z, 145);
    if (!Number.isFinite(this.fovState.fov)) {
      this.fovState.fov = 48;
      clearDampState(this.fovState);
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);

    if (dt >= 0.5) {
      this.impactFovKick = 0;
      this.impactRollRad = 0;
    } else if (safeDt > 0) {
      this.impactFovKick *= Math.exp(-13.5 * safeDt);
      this.impactRollRad *= Math.exp(-16.0 * safeDt);
      if (Math.abs(this.impactFovKick) < 0.0001) this.impactFovKick = 0;
      if (Math.abs(this.impactRollRad) < 0.00001) this.impactRollRad = 0;
    }
    this.stepImpactFeel(safeDt, dt >= 0.5);
    if (this.kickActive) this.camera.position.add(this.kickOffset);

    if (Math.abs(this.impactRollRad) > 0.00001) {
      _shakeEuler.set(0, 0, this.impactRollRad, 'YXZ');
      _shakeQuat.setFromEuler(_shakeEuler);
      this.camera.quaternion.multiply(_shakeQuat);
    }

    // Coherent multi-frequency 6-DOF `simplex-noise` trauma shake (X/Y/Z translation + Pitch/Yaw/Roll)
    this.trauma = Math.max(0, this.trauma - safeDt * 2.15);
    const shake = this.trauma * this.trauma;
    if (shake > 0.0001) {
      const sc = this.shakeClock;
      const tx = this.sampleShakeNoise(sc, 1.37, 13.5) * 1.18 * shake;
      const ty = this.sampleShakeNoise(sc, 14.83, 15.2) * 0.96 * shake;
      const tz = this.sampleShakeNoise(sc, 29.41, 12.1) * 0.65 * shake;

      // Anti-nausea caps: pitch/yaw ≤ ~1.8°, total roll (incl. impact roll) ≤ ~2.9°.
      const rollCap = Math.max(0.012, 0.05 - Math.abs(this.impactRollRad));
      const rotPitch = THREE.MathUtils.clamp(this.sampleShakeNoise(sc, 43.19, 16.4) * 0.048 * shake, -0.032, 0.032);
      const rotYaw = THREE.MathUtils.clamp(this.sampleShakeNoise(sc, 57.63, 14.9) * 0.042 * shake, -0.03, 0.03);
      const rotRoll = THREE.MathUtils.clamp(this.sampleShakeNoise(sc, 71.29, 13.6) * 0.072 * shake, -rollCap, rollCap);

      _camRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
      _camUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
      _camForward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);

      this.camera.position
        .addScaledVector(_camRight, tx)
        .addScaledVector(_camUp, ty)
        .addScaledVector(_camForward, tz);
      this.camera.position.y = Math.max(1.2, this.camera.position.y);

      _shakeEuler.set(rotPitch, rotYaw, rotRoll, 'YXZ');
      _shakeQuat.setFromEuler(_shakeEuler);
      this.camera.quaternion.multiply(_shakeQuat);
    }

    if (this.shakeBurst > 0) {
      this.shakeBurst = dt >= 0.5 ? 0 : Math.max(0, this.shakeBurst - safeDt * this.shakeBurstDecay);
      const e = this.shakeBurst * this.shakeBurst;
      if (e > 0.0001) {
        const sc = this.shakeClock;
        _camRight.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
        _camUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
        this.camera.position
          .addScaledVector(_camRight, this.sampleShakeNoise(sc, 101.3, 31.0) * 0.5 * e)
          .addScaledVector(_camUp, this.sampleShakeNoise(sc, 117.9, 34.0) * 0.4 * e);
        this.camera.position.y = Math.max(1.2, this.camera.position.y);
      }
    }

    const effectiveFov = this.composeImpactFov(this.fovState.fov);
    if (Math.abs(this.camera.fov - effectiveFov) > 0.0005) {
      this.camera.fov = effectiveFov;
      this.camera.updateProjectionMatrix();
    }
  }

  public dispose(): void {
    this.awakenTimeline?.kill();
    this.awakenTimeline = null;
    this.orbitControls?.dispose();
    this.orbitControls = null;
  }
}
