/**
 * Delta codec for the 3v3 MOBA snapshot stream (30 Hz).
 *
 * Server: `MobaDeltaEncoder` (one per room+team) turns the complete `moba_snapshot` built by the
 * simulation into a tiny `moba_snapshot_delta` (only changed fields) and tells you when to send
 * the full one instead.
 * Client: `createMobaSnapshotMerger()` turns deltas back into complete `moba_snapshot` objects so
 * existing snapshot code keeps working unchanged.
 */
import type { ServerWsPacket } from './protocol.ts';

export type MobaSnapshotPacket = Extract<ServerWsPacket, { type: 'moba_snapshot' }>;
export type MobaSnapshotDeltaPacket = Extract<ServerWsPacket, { type: 'moba_snapshot_delta' }>;

type Rec = Record<string, unknown> & { _d?: string[] };

/** Position-only changes on these keys can be throttled (client interpolates anyway). */
const MINION_MOTION_KEYS = new Set(['x', 'y', 'z', 'facingYaw']);

function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Changed fields of `cur` relative to `prev` (plus `_d` listing keys that disappeared). */
export function diffRecord(prev: Rec, cur: Rec, keyField: string): Rec | null {
  let out: Rec | null = null;
  for (const k in cur) {
    if (k === keyField || cur[k] === undefined) continue; // undefined == absent on the wire
    if (!sameValue(cur[k], prev[k])) {
      (out ??= {})[k] = cur[k];
    }
  }
  let dropped: string[] | null = null;
  for (const k in prev) {
    if (k !== keyField && prev[k] !== undefined && cur[k] === undefined) (dropped ??= []).push(k);
  }
  if (dropped) (out ??= {})._d = dropped;
  if (out) out[keyField] = cur[keyField];
  return out;
}

function applyPatch(base: Rec, patch: Rec, keyField: string): Rec {
  const next: Rec = { ...base };
  for (const k in patch) {
    if (k === '_d' || k === keyField) continue;
    next[k] = patch[k];
  }
  if (patch._d) {
    for (let i = 0; i < patch._d.length; i++) delete next[patch._d[i]];
  }
  return next;
}

export class MobaDeltaEncoder {
  private heroes = new Map<string, Rec>();
  private towers = new Map<string, Rec>();
  private minions = new Map<number, Rec>();
  private monsters = new Map<string, Rec>();
  private bushes = new Map<string, Rec>();
  /** Per-bush changes found by the last encode() (v2 `bushPatch`). */
  private bushPatch: Rec[] | null = null;
  /** Last encode() saw a bush appear or vanish: only the whole list can say that. */
  private bushListChanged = false;
  private slotOf = new Map<string, MobaSnapshotPacket['heroes'][number]['slot']>();

  /** Record `snap` as the state the client now holds (call for every full snapshot you send). */
  syncFull(snap: MobaSnapshotPacket): void {
    this.heroes.clear();
    this.towers.clear();
    this.minions.clear();
    this.monsters.clear();
    for (const h of snap.heroes) this.heroes.set(h.uid, h as unknown as Rec);
    for (const t of snap.towers) this.towers.set(t.id, t as unknown as Rec);
    for (const m of snap.minions) this.minions.set(m.id, m as unknown as Rec);
    for (const m of snap.monsters) this.monsters.set(m.id, m as unknown as Rec);
    this.bushes.clear();
    if (snap.bushes) for (const b of snap.bushes) this.bushes.set(b.id, b as unknown as Rec);
    this.slotOf.clear();
    for (const h of snap.heroes) if (typeof h.slot === 'number') this.slotOf.set(h.uid, h.slot);
  }

  encode(snap: MobaSnapshotPacket, flushMotion = false): MobaSnapshotDeltaPacket {
    const heroes: Rec[] = [];
    for (const h of snap.heroes) {
      const prev = this.heroes.get(h.uid);
      this.heroes.set(h.uid, h as unknown as Rec);
      if (typeof h.slot === 'number') this.slotOf.set(h.uid, h.slot);
      if (!prev) heroes.push(h as unknown as Rec);
      else {
        const d = diffRecord(prev, h as unknown as Rec, 'uid');
        if (d) heroes.push(d);
      }
    }
    const towers: Rec[] = [];
    for (const t of snap.towers) {
      const prev = this.towers.get(t.id);
      this.towers.set(t.id, t as unknown as Rec);
      if (!prev) towers.push(t as unknown as Rec);
      else {
        const d = diffRecord(prev, t as unknown as Rec, 'id');
        if (d) towers.push(d);
      }
    }
    const monsters: Rec[] = [];
    for (const m of snap.monsters) {
      const prev = this.monsters.get(m.id);
      this.monsters.set(m.id, m as unknown as Rec);
      if (!prev) monsters.push(m as unknown as Rec);
      else {
        const d = diffRecord(prev, m as unknown as Rec, 'id');
        if (d) monsters.push(d);
      }
    }

    const minions: Rec[] = [];
    const seen = new Set<number>();
    const removed: number[] = snap.removedMinionIds ? [...snap.removedMinionIds] : [];
    for (const m of snap.minions) {
      seen.add(m.id);
      const prev = this.minions.get(m.id);
      if (!prev) {
        this.minions.set(m.id, m as unknown as Rec);
        minions.push(m as unknown as Rec);
        continue;
      }
      const d = diffRecord(prev, m as unknown as Rec, 'id');
      if (!d) continue;
      // Throttle pure-motion updates to every other tick per minion (30 Hz -> 15 Hz).
      let motionOnly = true;
      for (const k in d) {
        if (k !== 'id' && !MINION_MOTION_KEYS.has(k)) {
          motionOnly = false;
          break;
        }
      }
      if (!flushMotion && motionOnly && ((snap.serverTick + m.id) & 1) === 1) continue; // prev kept: change accumulates
      this.minions.set(m.id, m as unknown as Rec);
      minions.push(d);
    }
    for (const id of this.minions.keys()) {
      if (!seen.has(id)) {
        this.minions.delete(id);
        if (!removed.includes(id)) removed.push(id);
      }
    }

    // v1 clients get the whole bush list whenever any bush changed; v2 clients get `bushPatch`.
    let bushes: MobaSnapshotPacket['bushes'];
    this.bushPatch = null;
    this.bushListChanged = false;
    if (snap.bushes) {
      let patch: Rec[] | null = null;
      let listChanged = snap.bushes.length !== this.bushes.size;
      for (const b of snap.bushes) {
        const prev = this.bushes.get(b.id);
        this.bushes.set(b.id, b as unknown as Rec);
        if (!prev) {
          listChanged = true;
          continue;
        }
        const d = diffRecord(prev, b as unknown as Rec, 'id');
        if (d) (patch ??= []).push(d);
      }
      if (listChanged) {
        this.bushes.clear();
        for (const b of snap.bushes) this.bushes.set(b.id, b as unknown as Rec);
        this.bushListChanged = true;
        bushes = snap.bushes;
      } else if (patch) {
        this.bushPatch = patch;
        bushes = snap.bushes;
      }
    }

    return {
      type: 'moba_snapshot_delta',
      roomCode: snap.roomCode,
      serverTick: snap.serverTick,
      serverTimeMs: snap.serverTimeMs ?? 0,
      elapsedSec: snap.elapsedSec,
      team1Kills: snap.team1Kills,
      team2Kills: snap.team2Kills,
      heroes: heroes as MobaSnapshotDeltaPacket['heroes'],
      towers: towers as MobaSnapshotDeltaPacket['towers'],
      minions: minions as MobaSnapshotDeltaPacket['minions'],
      ...(removed.length > 0 ? { removedMinionIds: removed } : {}),
      monsters: monsters as MobaSnapshotDeltaPacket['monsters'],
      ...(bushes ? { bushes } : {}),
      ...(snap.bushEvents ? { bushEvents: snap.bushEvents } : {}),
      ...(snap.mirages ? { mirages: snap.mirages } : {}),
      surrender: snap.surrender ?? null,
    };
  }

  /**
   * v2 wire form (clients that sent `moba_net_caps {v:2}`) of the packet encode() just returned:
   * hero patches keyed by seat slot instead of the ~28-char account uid, and only the bushes that
   * changed. Returns null if a hero's slot is unknown: send the v1 packet then.
   */
  compact(d: MobaSnapshotDeltaPacket): MobaSnapshotDeltaPacket | null {
    const heroesBySlot: Array<Partial<MobaSnapshotPacket['heroes'][number]> & { slot: number }> = [];
    for (const p of d.heroes) {
      if (typeof p.slot === 'number') {
        heroesBySlot.push(p as typeof heroesBySlot[number]); // whole record of a newly seen hero
        continue;
      }
      const slot = this.slotOf.get(p.uid);
      if (slot === undefined) return null;
      const { uid: _uid, ...rest } = p;
      heroesBySlot.push({ ...rest, slot });
    }
    const { bushes, ...rest } = d;
    return {
      ...rest,
      heroes: [],
      heroesBySlot,
      ...(this.bushListChanged && bushes ? { bushes } : this.bushPatch ? { bushPatch: this.bushPatch as never } : {}),
    };
  }
}

export interface MobaSnapshotMerger {
  /**
   * Feed every `moba_snapshot` / `moba_snapshot_delta` in arrival order.
   * Returns a COMPLETE `moba_snapshot` (fullSync:true => minions list is authoritative), or null
   * if a delta arrived before any base state (ignore it; the server resends a full soon).
   */
  apply(pkt: MobaSnapshotPacket | MobaSnapshotDeltaPacket): MobaSnapshotPacket | null;
  reset(): void;
}

export function createMobaSnapshotMerger(): MobaSnapshotMerger {
  let base: MobaSnapshotPacket | null = null;

  function mergeList<T extends Rec>(
    list: readonly T[],
    patches: readonly Rec[],
    keyField: string
  ): T[] {
    if (patches.length === 0) return list as T[];
    const byKey = new Map<unknown, Rec>();
    for (let i = 0; i < patches.length; i++) byKey.set(patches[i][keyField], patches[i]);
    const out: T[] = [];
    for (let i = 0; i < list.length; i++) {
      const p = byKey.get(list[i][keyField]);
      if (p) {
        out.push(applyPatch(list[i], p, keyField) as T);
        byKey.delete(list[i][keyField]);
      } else out.push(list[i]);
    }
    for (const p of byKey.values()) out.push(applyPatch({ [keyField]: p[keyField] }, p, keyField) as T);
    return out;
  }

  return {
    reset() {
      base = null;
    },
    apply(pkt) {
      if (pkt.type === 'moba_snapshot') {
        if (pkt.fullSync || !base) {
          base = pkt;
        } else {
          // Stand-alone immediate snapshot: complete heroes/towers/monsters, partial minions.
          const removed = pkt.removedMinionIds ? new Set(pkt.removedMinionIds) : null;
          const byId = new Map<number, MobaSnapshotPacket['minions'][number]>();
          for (const m of base.minions) if (!removed || !removed.has(m.id)) byId.set(m.id, m);
          for (const m of pkt.minions) byId.set(m.id, m);
          base = { ...pkt, fullSync: true, minions: Array.from(byId.values()), bushes: pkt.bushes ?? base.bushes };
        }
        return pkt;
      }
      if (!base) return null;
      const removed = pkt.removedMinionIds ? new Set(pkt.removedMinionIds) : null;
      const baseMinions = removed ? base.minions.filter((m) => !removed.has(m.id)) : base.minions;
      const merged: MobaSnapshotPacket = {
        type: 'moba_snapshot',
        roomCode: pkt.roomCode,
        serverTick: pkt.serverTick,
        serverTimeMs: pkt.serverTimeMs,
        elapsedSec: pkt.elapsedSec,
        fullSync: true,
        team1Kills: pkt.team1Kills,
        team2Kills: pkt.team2Kills,
        heroes: (pkt.heroesBySlot
          ? mergeList(base.heroes as unknown as Rec[], pkt.heroesBySlot as unknown as Rec[], 'slot')
          : mergeList(base.heroes as unknown as Rec[], pkt.heroes as unknown as Rec[], 'uid')) as unknown as MobaSnapshotPacket['heroes'],
        towers: mergeList(base.towers as unknown as Rec[], pkt.towers as unknown as Rec[], 'id') as unknown as MobaSnapshotPacket['towers'],
        minions: mergeList(baseMinions as unknown as Rec[], pkt.minions as unknown as Rec[], 'id') as unknown as MobaSnapshotPacket['minions'],
        monsters: mergeList(base.monsters as unknown as Rec[], pkt.monsters as unknown as Rec[], 'id') as unknown as MobaSnapshotPacket['monsters'],
        bushes:
          pkt.bushes ??
          (pkt.bushPatch && base.bushes
            ? (mergeList(base.bushes as unknown as Rec[], pkt.bushPatch as unknown as Rec[], 'id') as unknown as MobaSnapshotPacket['bushes'])
            : base.bushes),
        ...(pkt.bushEvents ? { bushEvents: pkt.bushEvents } : {}),
        ...(pkt.mirages ? { mirages: pkt.mirages } : {}),
        surrender: pkt.surrender ?? null,
      };
      base = merged;
      return merged;
    },
  };
}
