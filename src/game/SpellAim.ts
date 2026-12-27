import * as THREE from 'three';
import {
  MOBA_EXECUTE_RANGE, MOBA_FLASH_RANGE, MOBA_MAP_CONFIG, MOBA_PARALYSIS_LEVEL, MOBA_SMITE_RANGE, MOBA_SUMMONER_SPELL_MAP,
} from '../../shared/combatConstants';
import type { MobaSummonerSpellId } from '../../shared/protocol';
import type { AimPoint, UltimateSpec } from '../../shared/ultimateTargeting';
import { Mark } from './UltimateView';

/** The support spells that go somewhere, and how far. The others work on the hero and need no aim. */
export const SPELL_REACH: Partial<Record<MobaSummonerSpellId, number>> = {
  flash: MOBA_FLASH_RANGE,
  execute: MOBA_EXECUTE_RANGE,
  smite: MOBA_SMITE_RANGE,
};
/** A key let go sooner than this was a tap: the spell goes off the quick way. */
export const SPELL_TAP_MS = 170;

export interface SpellFoe extends AimPoint {
  what: 'hero' | 'monster' | 'minion';
}

/** What the spell would hit: the foe in reach that stands closest to the pointer, as the server picks it. */
export function spellTarget(spell: MobaSummonerSpellId, level: number, me: AimPoint, aim: AimPoint, foes: readonly SpellFoe[]): SpellFoe | null {
  const reach = SPELL_REACH[spell] ?? 0;
  let best: SpellFoe | null = null;
  let off = Infinity;
  for (const f of foes) {
    if (spell === 'execute' ? f.what !== 'hero' : f.what === 'hero' && level < MOBA_PARALYSIS_LEVEL) continue;
    if (Math.hypot(f.x - me.x, f.z - me.z) > reach) continue;
    const d = Math.hypot(f.x - aim.x, f.z - aim.z);
    if (d < off) {
      off = d;
      best = f;
    }
  }
  return best;
}

/** Unit vector from the hero to the pointer; null when the pointer is on the hero. */
export function spellDirection(me: AimPoint, aim: AimPoint): AimPoint | null {
  const x = aim.x - me.x, z = aim.z - me.z, len = Math.hypot(x, z);
  return len < 0.35 ? null : { x: x / len, z: z / len };
}

const area = (shape: UltimateSpec['shape'], range: number, radius: number) => ({ shape, range, radius }) as UltimateSpec;

/** The marks on the ground while a support spell is being aimed. */
export class SpellAim {
  readonly group = new THREE.Group();
  /** Aimed with the button on the screen: a click casts it, not letting go of the key. */
  sticky = false;
  spell: MobaSummonerSpellId | null = null;
  since = 0;
  private readonly reach = new Mark();
  private readonly way = new Mark();
  private readonly end = new Mark();
  private time = 0;

  constructor() {
    this.group.add(this.reach.mesh, this.way.mesh, this.end.mesh);
    this.group.visible = false;
  }

  start(spell: MobaSummonerSpellId, sticky: boolean, nowMs: number): void {
    this.spell = spell;
    this.sticky = sticky;
    this.since = nowMs;
    this.group.visible = false;
  }

  stop(): void {
    this.spell = null;
    this.group.visible = false;
  }

  show(me: AimPoint, aim: AimPoint | null, target: AimPoint | null, ground: number, dt: number): void {
    const spell = this.spell;
    if (!spell) return;
    this.time += dt;
    const reach = SPELL_REACH[spell] ?? 0;
    const color = new THREE.Color(MOBA_SUMMONER_SPELL_MAP[spell].accentHex).getHex();
    this.group.visible = true;
    this.reach.set(area('circle', reach, reach), me, me, ground, color, true, 2 - MOBA_MAP_CONFIG.halfSize);
    this.way.mesh.visible = this.end.mesh.visible = false;
    if (spell === 'flash') {
      const dir = aim && spellDirection(me, aim);
      if (dir) {
        const at = { x: me.x + dir.x * reach, z: me.z + dir.z * reach };
        this.way.set(area('line', reach, 0.55), me, at, ground, color);
        this.end.set(area('circle', reach, 1.25), me, at, ground, color);
      }
    } else if (target) {
      this.end.set(area('circle', reach, 1.7), me, target, ground, color);
    }
    for (const m of [this.reach, this.way, this.end]) m.tick(this.time);
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const m of [this.reach, this.way, this.end]) m.dispose();
  }
}
