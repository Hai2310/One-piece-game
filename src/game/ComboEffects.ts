import { comboPath } from './comboPath';
import { ComboArt } from './ComboArt';
import { strikeColor } from './StrikeEffects';
import type { FormSyncProfile } from './FormSyncProfiles';
import * as THREE from 'three';
import { chainBeat, HERO_STROKES, ROYAL_HAKI, type MouseRoute } from '../../shared/mouseCombos';
import type { FighterId } from '../../shared/economyCatalog';
import type { VFXManager } from './VFXManager';
import { ComboRibbons } from './ComboRibbons';
import { Spark } from './vfx/strikeSparks';
import { strikeStyle } from './vfx/strikeStyle';

const { sin, cos, PI } = Math;


export class ComboEffects {
  readonly art=new ComboArt();
  readonly ribbons = new ComboRibbons();
  private readonly center = new THREE.Vector3();
  private readonly tip = new THREE.Vector3();

  constructor(private readonly fx: VFXManager) {}

  // Draw from the real wind-up to the moving limb. Skip stationary bones and teleports.
  // Each fighting form gets its own stroke: razor arcs for blades, wide crescents for kicks,
  // speed lines for fists, triple rakes for claws; heavy swings leave fading afterimages.
  trace(hero: FighterId, start: THREE.Vector3, end: THREE.Vector3, yaw: number,
        side: number, hue: number, power: number, profile?: FormSyncProfile) {
    const length = start.distanceTo(end);
    if (length < .16 || length > 20) return;
    const strikes = this.fx.strikes as VFXManager['strikes'] | undefined;
    const focus = strikes ? strikes.focus(end) : 1;
    if (focus < 0) return;
    const [, , lean] = HERO_STROKES[hero];
    const look = strikeStyle(hero, profile, hue);
    const form = look.form, element = look.element;
    const low = this.fx.reducedStrikeFx;
    const s = side || 1;
    const bend = Math.min(length*(form === 'kick' ? .55 : form === 'blade' ? .6 : .42),
      form === 'kick' ? 1.6 : form === 'blade' ? 1.4 : form === 'shot' ? 0 : form === 'tide' ? .9 : .34);
    const dx = cos(yaw)*s, dz = -sin(yaw)*s;
    const ink = element === 'haki' || element === 'dark';
    const edge = element === 'haki' ? 0xff1e3c : hue;
    const core = ink ? -(element === 'haki' ? 0x1a0006 : 0x0c0418) : 0xfff8df;
    const width = (.22 + power*.065)*(form === 'blade' || form === 'shot' ? .62 : form === 'kick' || form === 'crush' ? 1.15 : 1);
    const duration = .18 + power*.024 + (power >= 2 ? .04 : 0);
    const alpha = .8 + .2*focus;
    const hot = form === 'blade' ? 1.3 : form === 'shot' ? 1.1 : .8;
    const curl = form === 'spiral' ? .5 : form === 'tide' ? .25 : 0;
    const stroke = (offset: number, rise: number, b: number, w: number, a: number, delay: number,
      edgeHex = edge, coreHex = core, h = hot) =>
      this.ribbons.emit(edgeHex, coreHex, w, duration, delay, (t,out) => {
        const curve = sin(t*PI)*b;
        const wave = curl ? sin(t*PI*2.2)*curl*b : 0;
        out.lerpVectors(start, end, t);
        out.x += dx*(curve+offset) - dz*wave*.4;
        out.y += curve*lean + rise + wave;
        out.z += dz*(curve+offset) + dx*wave*.4;
      }, 1, h, a, form === 'blade' ? 1.25 : 1);
    if (form === 'claw') {
      for (let i = -1; i <= 1; i++) stroke(i*.16, i*.26, bend, width*.5, alpha*(i ? .85 : 1), Math.abs(i)*.012);
    } else {
      stroke(0, 0, bend, width, alpha, 0);
      // Razor edge glint riding the outside of sword arcs.
      if (form === 'blade' && !low) stroke(.06, .05, bend*1.08, width*.28, alpha, .008, 0xffffff, 0xffffff, 1.6);
      // Speed lines alongside punches.
      if ((form === 'fist' || form === 'crush') && !low)
        for (const o of [-.3, .3]) stroke(o, o*.6, bend*.4, width*.22, alpha*.55, .02, hue, 0xfff8df, .4);
    }
    // Heavy swings: two afterimages trail the stroke, dimmer and narrower.
    if (power >= 2 && !low) {
      stroke(-.12, -.06, bend*.86, width*.8, alpha*.42, .03);
      stroke(-.24, -.12, bend*.72, width*.6, alpha*.22, .06);
    }
    const sx = strikes?.sparks;
    if (!sx || low) return;
    if (element === 'fire') sx.spray(Spark.Ember, end, 3+power, look.accent, hue, 3.2, .1, .4, 0, 1, 0, .8, 1, -3, 2);
    else if (element === 'lightning') sx.mark(Spark.Bolt, end, dx, .3, dz, .12, look.accent, .55, 1.1);
    else if (element === 'ice') sx.spray(Spark.Shard, end, 2+power, look.accent, hue, 4, .12, .3, 0, .4, 0, 1, 1, 9, 3, 14);
    else if (element === 'water') sx.spray(Spark.Streak, end, 2+power, look.accent, 0xffffff, 6, .1, .3, 0, .8, 0, 1, 1, 14, 1.5);
  }

  // A short inward stroke acknowledges a valid input while the player can still extend it.
  charge(hero: FighterId, origin: THREE.Vector3, yaw: number, tint: number, route: MouseRoute, profile: FormSyncProfile) {
    const [, , lean] = HERO_STROKES[hero];
    const edge = strikeColor(hero, profile);
    const dx = sin(yaw), dz = cos(yaw);
    const phase = lean + route.left*0.81 + route.right*1.04;
    const sign = route.family === 1 || route.family === 3 ? -1 : 1;
    this.ribbons.emit(edge, tint, 0.17+route.right*0.022, 0.33, 0, (t, out) => {
      const a = phase + t*sign*PI;
      const r = (1.65+route.left*0.1)*(1-t)+0.26;
      const x = r*cos(a), z = r*sin(a)+t;
      out.set(origin.x+dz*x+dx*z, origin.y+0.16+t*1.48, origin.z-dx*x+dz*z);
    });
  }

  beat(hero: FighterId, origin: THREE.Vector3, yaw: number, tint: number, route: MouseRoute,
       beat: number, final: boolean, reach: number, height: number,
       profile: FormSyncProfile, source: THREE.Vector3, form=0) {
    const [style, , lean] = HERO_STROKES[hero];
    const edge = strikeColor(hero, profile);
    const { left, right, family } = route;
    const low = this.fx.reducedStrikeFx;
    const dx = sin(yaw), dz = cos(yaw);
    const {side}=chainBeat(hero,form,route,beat,final,profile.luffyFormMode==='snakeman');
    const phase = lean + left * 0.61 + beat * 1.93;
    // Cap the footprint of long chains, especially for giants and close duel cameras.
    const scale = Math.min(1.24, (.86 + left*.033 + right*.023) * Math.min(1.2, height/1.6));
    const distance = final || beat === 0 ? reach : reach * (0.76 + 0.18 * sin(phase));
    const y = final ? Math.min(height, 2.1) : height;
    const pos = this.center.set(origin.x + dx * distance, origin.y + y, origin.z + dz * distance);

    this.art.play(hero,form,profile,route,beat,final,source,pos,yaw,low);
    if (this.fx.moves && (final || (!low && beat === 0))) {
      this.fx.moves.combo({ id: hero, form, snake: profile.luffyFormMode === 'snakeman', tint,
        at: origin, yaw, floor: this.fx.floorAt }, pos, source, route, final, side, scale);
    }
    // Wakes follow the actual striking socket, leaving the hero's silhouette visible.
    if (!low && (final || beat%2===0)){
      const color = family === 4 ? 0xfff4d2 : family === 5 ? edge : tint;
      const width=(style==='crush'?.26:style==='blade'?.13:.17)*scale;
      const path=comboPath(hero,form,profile.luffyFormMode==='snakeman',route,side,beat,final,yaw);
      const strands=final?path.count:1;
      for(let lane=0;lane<strands;lane++){
        this.ribbons.emit(edge,color,width*(lane===0?1:.68),final?.34:.19,lane*.018,
          (t,out)=>path.sample(t,lane,source,pos,out));
      }
    }
    if (!final) return;

    this.fx.strikes.burst(hero, profile, pos, yaw, side, right >= 5 ? 4 : 3, low, 'finish');
    if(right===5)this.fx.spawnGroundCrater(this.tip.set(pos.x,origin.y+.08,pos.z),scale*2.25,edge,.86);
    const bolt = (x: number, h: number, z: number, hue = edge, dark = false) => {
      this.tip.set(pos.x + (dz*x+dx*z)*scale, pos.y + h*scale, pos.z + (dz*z-dx*x)*scale);
      // Hold the main fork through the crest of the strike. Thin branches decay first.
      this.ribbons.emit(hue, dark ? -hue : 0xbaf7ff, scale*(dark ? 0.33 : 0.26), 0.49, 0,
        (t, out) => {
          const k = Math.round(48*t);
          const noise = (n: number) => sin(n*49.53+phase)*0.36 + cos(n*13.17+phase)*0.21;
          const jump = THREE.MathUtils.lerp(noise(Math.floor(k/4)), noise(Math.floor(k/4)+1), (k%4)/4);
          const bend = (jump + 0.06*sin(k*3.8)) * sin(PI*t)*scale;
          out.lerpVectors(pos, this.tip, t);
          out.x += dz*bend;
          out.y += (h > 3 ? 0.14 : 0.85)*bend;
          out.z -= dx*bend;
        });
      this.fx.spawnSimplexLightningBolt(pos, this.tip, {colorHex: hue, coreHex: dark ? 0x120411 : 0xffffff,
        segments: low ? 8 : 14, displacement: scale*0.55, duration: 0.27, width: scale*0.19,
        branches: low ? 0 : 1});
    };

    this.fx.spawnDirectionalSparks(pos, low ? 4 : 6+left, edge, scale*0.82);


    if (!low && (profile.conquerorLightning || ROYAL_HAKI.has(hero))) {
      bolt(-2.94*side, 1.9, 0.42, 0xff1744, true);
      if (right >= 4) bolt(3.35*side, 0.62, -0.77, 0xf90038, true);
    }

  }
}
