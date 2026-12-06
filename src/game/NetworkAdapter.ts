import type { Vector3 } from 'three';
import type { CharacterId, FighterState, Gear4SubMode, StageId } from './types';

/**
 * Deterministic Input Frame & State Snapshot contract designed for seamless Colyseus (`colyseus.js`)
 * authoritative multiplayer rooms (1v1 / 3v3 Online Ranked Matchmaking).
 */
export interface SerializedInputFrame {
  frame: number;
  slot: 1 | 2;
  moveX: number;
  moveZ: number;
  actionsMask: number;
  timestampMs: number;
  formRequest?: number | null;
}

export interface SerializedFighterState {
  slot: 1 | 2;
  characterId: CharacterId;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  rage: number;
  stamina: number;
  formIndex: number;
  subMode: Gear4SubMode;
  state: FighterState;
}

export interface SerializedMatchSnapshot {
  frame: number;
  stage: StageId;
  p1Pos: { x: number; y: number; z: number };
  p2Pos: { x: number; y: number; z: number };
  p1Hp: number;
  p2Hp: number;
  p1Rage: number;
  p2Rage: number;
}

export interface INetworkTransport {
  readonly connected: boolean;
  readonly roomId: string | null;
  readonly currentFrame: number;
  connect(roomId: string): Promise<void>;
  sendLocalInput(frame: SerializedInputFrame): void;
  advanceSimulationFrame(
    p1Pos: Vector3,
    p2Pos: Vector3,
    p1Hp: number,
    p2Hp: number,
    p1Rage: number,
    p2Rage: number,
    stage: StageId
  ): void;
  onRemoteSnapshot(cb: (snapshot: SerializedMatchSnapshot) => void): () => void;
  disconnect(): void;
}

export const NET_ACTION_BITS = {
  JUMP: 1 << 0,
  DASH: 1 << 1,
  LIGHT: 1 << 2,
  HEAVY: 1 << 3,
  GUARD: 1 << 4,
  SKILL_1: 1 << 5,
  SKILL_2: 1 << 6,
  ULTIMATE: 1 << 7,
  AWAKEN_E: 1 << 8,
  ASSIST_C: 1 << 9,
  SWITCH_V: 1 << 10,
} as const;

/**
 * Default zero-latency local loopback adapter used in Offline 1P vs AI, 2P Local, and Training Lab,
 * ready to swap with a `ColyseusRoomTransport` when connecting to a multiplayer room.
 */
export class LocalLoopbackNetworkAdapter implements INetworkTransport {
  public connected = false;
  public roomId: string | null = null;
  public currentFrame = 0;
  private lastInput: SerializedInputFrame | null = null;
  private listeners = new Set<(snapshot: SerializedMatchSnapshot) => void>();

  public async connect(roomId: string): Promise<void> {
    this.roomId = roomId;
    this.connected = true;
    this.currentFrame = 0;
  }

  public sendLocalInput(frame: SerializedInputFrame): void {
    this.lastInput = frame;
  }

  public getLastLocalInput(): SerializedInputFrame | null {
    return this.lastInput;
  }

  public advanceSimulationFrame(
    p1Pos: Vector3,
    p2Pos: Vector3,
    p1Hp: number,
    p2Hp: number,
    p1Rage: number,
    p2Rage: number,
    stage: StageId
  ): void {
    this.currentFrame += 1;
    if (this.listeners.size === 0) return;
    const snapshot: SerializedMatchSnapshot = {
      frame: this.currentFrame,
      stage,
      p1Pos: { x: p1Pos.x, y: p1Pos.y, z: p1Pos.z },
      p2Pos: { x: p2Pos.x, y: p2Pos.y, z: p2Pos.z },
      p1Hp,
      p2Hp,
      p1Rage,
      p2Rage,
    };
    for (const cb of this.listeners) {
      cb(snapshot);
    }
  }

  public onRemoteSnapshot(cb: (snapshot: SerializedMatchSnapshot) => void): () => void {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  }

  public disconnect(): void {
    this.connected = false;
    this.roomId = null;
    this.listeners.clear();
  }
}
