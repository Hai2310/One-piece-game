import * as THREE from 'three';
import type { Vector3 } from 'three';
import type { FighterId } from '../../shared/economyCatalog';
import { HERO_STROKES } from '../../shared/mouseCombos';
import type { FormSyncProfile } from './FormSyncProfiles';
import { Shape, StrikeShapes } from './StrikeShapes';
import { Spark, StrikeSparks } from './vfx/strikeSparks';
import { strikeImpact, strikeStyle, swingAccent } from './vfx/strikeStyle';

const { PI, sin, cos } = Math;
const _at = new THREE.Vector3();
const _probe = new THREE.Vector3();

interface ComboTrack { hero: string; x: number; z: number; swingAt: number; swings: number; hitAt: number; hits: number }

export function strikeColor(hero: FighterId, profile: FormSyncProfile) {
  switch (profile.vfxTheme) {
    case 'sanji_wind': return 0xffedb5;
    case 'sanji_diable_flame': return 0xff6518;
    case 'sanji_ifrit_plasma': return 0x21caff;
    case 'zoro_asura_nine': return 0xb269ff;
    case 'zoro_koh_hellfire_haki': return 0x2dff8c;
    case 'kaido_dragon_flame': return 0xff7a15;
    case 'gear2_jet_steam': return 0xff9daf;
    case 'gear5_nika_toon_haki': return 0xff1029;
    default: return HERO_STROKES[hero][1];
  }
}

export class StrikeEffects extends StrikeShapes {
  /** Camera-facing flashes, glints, sparks and marks; renders as a child of the silhouettes. */
  readonly sparks = new StrikeSparks();
  /** Optional: the local player's hero. Its strikes near the screen centre get a little brighter. */
  localHero: FighterId | null = null;
  private camera: THREE.Camera | null = null;
  private now = 0;
  private readonly tracks: ComboTrack[] = Array.from({ length: 12 }, () =>
    ({ hero: '', x: 0, z: 0, swingAt: -9, swings: 0, hitAt: -9, hits: 0 }));

  constructor() {
    super();
    this.mesh.add(this.sparks.mesh);
    this.mesh.onBeforeRender = (_renderer, _scene, camera) => { this.camera = camera; };
  }

  protected childrenActive() { return this.sparks.active; }

  update(dt: number) {
    this.now += dt;
    this.sparks.update(dt);
    super.update(dt);
  }

  dispose() {
    this.sparks.dispose();
    super.dispose();
  }

  /** 1 at the screen centre, 0 at the edge, -1 off screen (the effect is skipped). */
  focus(p: Vector3, margin = 1.25): number {
    const cam = this.camera;
    if (!cam) return 1;
    const v = _probe.copy(p).project(cam);
    if (!(v.z <= 1) || Math.abs(v.x) > margin || Math.abs(v.y) > margin) return -1;
    return 1 - THREE.MathUtils.smoothstep(Math.hypot(v.x, v.y), .35, 1.05);
  }

  /**
   * Beat number of a strike inside its combo: the same hero swinging (or landing) again
   * nearby within about a second continues the count. The 3rd and later beats hit harder.
   */
  comboBeat(hero: FighterId, p: Vector3, phase: 'swing' | 'finish' | 'hit'): number {
    if (phase === 'finish') return 0;
    let track: ComboTrack | null = null;
    let oldest = this.tracks[0];
    for (const t of this.tracks) {
      if (t.hero === hero && (p.x-t.x)**2+(p.z-t.z)**2 < 49 &&
        this.now-Math.max(t.swingAt,t.hitAt) < 1.2) { track = t; break; }
      if (Math.max(t.swingAt,t.hitAt) < Math.max(oldest.swingAt,oldest.hitAt)) oldest = t;
    }
    if (!track) {
      track = oldest;
      track.hero = hero; track.swings = track.hits = 0; track.swingAt = track.hitAt = -9;
    }
    track.x = p.x; track.z = p.z;
    if (phase === 'hit') {
      track.hits = this.now-track.hitAt < 1.05 ? track.hits+1 : 1;
      track.hitAt = this.now;
      return track.hits;
    }
    track.swings = this.now-track.swingAt < 1 ? track.swings+1 : 1;
    track.swingAt = this.now;
    return track.swings;
  }

  burst(hero: FighterId, profile: FormSyncProfile, pos: Vector3, yaw: number, side: number,
        power: number, low: boolean, phase: 'swing' | 'finish' | 'hit') {
    const hue = strikeColor(hero,profile);
    const sign = side || 1;
    const tilt = HERO_STROKES[hero][2]*sign;
    const finish = phase === 'finish';
    const hit = phase === 'hit';
    const emphasis = this.focus(pos, finish || power >= 3 ? 1.5 : 1.2);
    if (emphasis < 0) return;
    const beat = this.comboBeat(hero, pos, phase);
    const late = beat >= 4 ? .8 : beat === 3 ? .5 : 0;
    // 1 light, 2 heavy, 3 finisher; late combo beats climb toward the finisher burst.
    const weight = Math.min(3.2, (finish || power >= 4 ? 3 : power >= 3 ? 2.4 : power >= 2 ? 2 : 1) + late);
    const gain = (.84+.16*emphasis)*(this.localHero === hero && emphasis > .5 ? 1.12 : 1);
    const big = finish || power >= 3 || late >= .8;
    const scale = ((finish ? 1.06 : hit ? .56 : .72) + power*.105)*(1+.1*late);
    const life = finish ? .49 : hit ? .26 : .32;
    const form = profile.vfxTheme;
    const style = strikeStyle(hero, profile, hue);
    if (hit || finish) strikeImpact(this.sparks, style, pos, yaw, tilt, hue, weight, emphasis, low);
    else swingAccent(this.sparks, style, pos, yaw, tilt, hue, weight, emphasis, low);
    const draw = (shape: Shape, color: number, x: number, y: number, z: number,
                  angle: number, w: number, h: number, depth: number,
                  vx = 0, vy = 0, vz = .44, delay = 0) =>
      this.emit(pos,yaw,scale,shape,color,x,y,z,angle,w,h,depth,vx,vy,vz,delay,life,gain);
    const ring = (r: number, color = hue, z = 0, delay = 0) =>
      draw(Shape.Ring,color,0,0,z,0,r,r,.12,0,0,.6,delay);
    const orb = (r: number, color = hue, x = 0, y = 0, z = 0) =>
      draw(Shape.Shell,color,x,y,z,0,r,r,r,0,.18,.28);
    const cut = (angle: number, color = hue, width = 1.78, offset = 0, delay = 0) =>
      draw(Shape.Crescent,color,-sin(angle)*offset,cos(angle)*offset,0,angle,width,.18,.84,0,0,1.04,delay);
    const bolt = (angle: number, color = hue, len = 2.35, x = 0, y = 0) =>
      draw(Shape.Bolt,color,x,y,0,angle,.42,len,.08,-sin(angle)*.55,cos(angle)*.55);
    const radial = (n: number, fn: (a: number,i: number) => void) => {
      for (let i=0; i<n; i++) fn(tilt+2*PI*i/n,i);
    };
    const flames = (color: number, inner: number, count = 5) => {
      const n = low ? 3 : count;
      for (let i=0; i<n; i++) {
        const t = 2*i/(n-1)-1;
        draw(Shape.Flame,i%2 ? inner : color,t*.48,-.42,-.14*Math.abs(t),-.62*t,
          .38,2.38-.9*Math.abs(t),.4,t*.48,.84,.32,i*.012);
      }
    };
    const spikes = (n: number, color: number, height: number, width: number) =>
      radial(n,(a,i) => draw(Shape.Shard,color,-.36*sin(a),.36*cos(a),0,a,width,
        height*(i%2 ? .74 : 1),width*.85,-.82*sin(a),.82*cos(a),i%2 ? -.44 : .44,i*.009));
    const wings = (n: number, primary: number, secondary: number) => {
      for (let s=-1;s<=1;s+=2) for (let i=0;i<n;i++) {
        draw(Shape.Feather,i%2 ? secondary : primary,s*.15,-.28,0,-s*(.74+i*.29),
          .36,2.65-i*.29,.18,s*.55,.36-i*.12,-.6,i*.022);
      }
    };

    switch (hero) {
      case 'luffy':
      case 'luffy_post_ts':
        switch (profile.luffyFormMode) {
          case 'gear2':
            for (let s=-1;s<=1;s+=2) draw(Shape.Vortex,0xffeaea,s*.38,.15,0,s,.66,.84,.16,s*.55,1.15);
            break;
          case 'gear3':
            ring(1.48,0xfff4d9);
            ring(1.14,hue,.48,.052);
            if (big) spikes(7,0xffcb68,1.82,.13);
            break;
          case 'boundman':
            for (let i=0;i<3;i++) ring(1.12-i*.19,i===1 ? 0x250f22 : 0xf31a47,i*.56,i*.032);
            break;
          case 'snakeman':
            for (let s=-1;s<=1;s+=2) bolt(s*1.17,0xfb2049,2.16);
            draw(Shape.Vortex,0x401323,0,0,0,tilt,1.1,.84,.2);
            break;
          case 'gear5':
            ring(1.19,0xd80018);
            radial(low ? 3 : 5,(a,i)=>bolt(a,i%2 ? 0xff471e : 0xff0628,big ? 2.86 : 1.9));
            draw(Shape.Star,0xff9966,0,0,0,tilt,.67,.67,.12);
            break;
          default:
            ring(.78,0xfff3d9);
            if (hero === 'luffy_post_ts') ring(.52,0xb31132,-.4,.036);
            else if (!low) spikes(5,0xffab64,.82,.07);
        }
        break;
      case 'zoro':
      case 'zoro_pre_ts': {
        const asura = form === 'zoro_asura_nine';
        const hell = form === 'zoro_koh_hellfire_haki';
        const lean = hero === 'zoro_pre_ts' ? -.45*sign : .62*sign;
        for (let i=-1;i<=1;i++) {
          cut(lean+.09*i,i ? hue : 0xecffed,2.05,i*.43,(i+1)*.018);
          if (asura && (!low || big)) {
            cut(lean+1.04,0x8838f9,1.68,i*.39,.072);
            cut(lean-1.04,0xdeb4ff,1.68,i*.39,.108);
          }
        }
        if (hell) flames(0x14fa84,0x4dcfff,3);
        break;
      }
      case 'sanji':
      case 'sanji_pre_ts':
        cut(sign*(hero === 'sanji' ? 1.18 : .67),hue,1.54);
        if (form === 'sanji_ifrit_plasma') {
          flames(hue,0x93ffff);
          bolt(-sign*1.18,0x95ecff,1.64);
        } else if (form === 'sanji_diable_flame') flames(hue,0xffba1f);
        break;
      case 'nami_pre_ts':
        orb(.56,0xff6e57,-.58); orb(.56,0x69ccff,.58); orb(.52,0xffdf46,0,.82);
        break;
      case 'nami_storm':
        for (let i=-1;i<=1;i++) orb(.72,0x535582,i*.68,1.6-.22*i*i);
        bolt(PI,0xffce25,2.35,0,1.68);
        break;
      case 'usopp_sogeking':
        draw(Shape.Star,0xff8612,0,0,0,tilt,1,1,.18);
        spikes(5,hue,1.46,.1);
        break;
      case 'usopp_snipe':
        radial(5,a => draw(Shape.Petal,0x51c42c,0,0,0,a,.42,1.48,.22));
        orb(.42,0xff492e);
        break;
      case 'chopper_pre_ts':
        for (let s=-1;s<=1;s+=2) {
          draw(Shape.Shard,0xffd498,s*.18,-.46,0,-s*.58,.28,1.94,.2);
          draw(Shape.Shard,hue,s*.64,.3,0,s*.08,.16,.78,.14);
        }
        break;
      case 'chopper_monster':
        for (let j=-2;j<=2;j++) cut(1.22*sign,hue,1.38-.13*j*j,j*.42,.015*(j+2));
        break;
      case 'robin_pre_ts':
      case 'robin_bloom': {
        const bloom = hero === 'robin_bloom';
        radial(bloom && !low ? 8 : 5,(a,i) =>
          draw(Shape.Petal,i%2 ? hue : bloom ? 0xe62783 : 0x9658d5,0,0,0,a,.54,bloom ? 1.8 : 1.32,
            .16,-sin(a)*.68,cos(a)*.68+.32,.22,i*.012));
        break;
      }
      case 'franky_pre_ts':
        ring(.82); ring(.56,0xffbc33,.64,.04);
        spikes(4,0xff8621,1.12,.18);
        break;
      case 'franky_cyborg':
        ring(.94); ring(.56,0xffea5e,.52,.04);
        draw(Shape.Shard,hue,0,0,.24,0,.28,.28,2.32,0,0,1.95);
        break;
      case 'brook_pre_ts':
        cut(tilt,0xe0f8ff,2.26); cut(tilt+.12,0xbd9aff,1.66,.44,.056);
        break;
      case 'brook_soul':
        cut(tilt); draw(Shape.Vortex,0x27f2ae,.26,.38,0,tilt,.76,.96,.14,0,.92);
        if (!low) spikes(4,0xb9faff,1.34,.12);
        break;
      case 'jinbe_tide':
        draw(Shape.Vortex,hue,0,0,0,tilt,1.66,1.34,.36);
        radial(low ? 3 : 6,a => orb(.21,0x96eeff,1.4*cos(a),1.4*sin(a)));
        break;
      case 'boa_empress':
        draw(Shape.Heart,hue,0,.16,0,tilt*.22,1.13,1.13,.96,0,.45);
        if (!low) draw(Shape.Heart,0xff3a85,sign*.88,.74,0,-tilt*.52,.48,.48,.52,sign*.54,.72,0,.048);
        break;
      case 'smoker_white':
        radial(low ? 4 : 7,(a,i) => draw(Shape.Shell,i%2 ? 0xc2ccd9 : 0xf5f9ff,.64*cos(a),.55*sin(a),i*.15,
          0,.59,.63,.82,.55*cos(a),.84,.82));
        break;
      case 'law_surgeon':
        orb(big ? 2.03 : 1.46,0x218dff);
        cut(.04*sign,hue,2.08,0,.06);
        break;
      case 'ace_flame':
        flames(0xfe3f04,0xff9e0e,7); ring(.72,0xffbd2a);
        break;
      case 'enel_god':
        radial(low ? 3 : 5,a => bolt(a,0x59cfff,2.12)); orb(.56,0xd6fbff);
        break;
      case 'magellan_venom':
        for (let i=-1;i<=1;i++) {
          draw(Shape.Flame,profile.formKey.endsWith('demon') ? 0xe72250 : 0x8b15bd,
            i*.3,-.54,0,-i*.42,.5,2.34,.55,i*.3,.14,.8);
          orb(.35,hue,i*1.18,1.54);
        }
        break;
      case 'marco_phoenix':
        wings(low ? 3 : 5,0x00bbff,0x4afdea);
        draw(Shape.Flame,0xffc22a,0,-.48,0,0,.34,1.62,.28);
        break;
      case 'doflamingo_string':
        for (let i=-2;i<=2;i++) draw(Shape.Crescent,i%2 ? 0xfff6fd : hue,
          0,i*.29,0,tilt+i*.11,2.2,.046,.6,0,0,1.24,.014*(i+2));
        break;
      case 'kizaru_light':
        for (let i=0;i<2;i++) draw(Shape.Crescent,0xffca17,0,0,0,tilt+i*PI/2,2.24,.112,.12);
        orb(.48,0xffed81);
        break;
      case 'akainu_magma':
        flames(0xb71a0a,0xff4c00); spikes(low ? 3 : 6,0x60201b,1.38,.25);
        break;
      case 'aokiji_frost':
        spikes(6,0x59cfff,1.76,.28); if (!low) spikes(3,0xd1fdff,1.14,.16);
        break;
      case 'katakuri_mochi':
        ring(.96,0xffdfd6); orb(.57,0x291634);
        if (profile.formKey.endsWith('zangiri')) spikes(8,0x5a1b50,.94,.16);
        break;
      case 'fujitora_gravity':
        for (let i=0;i<3;i++) draw(Shape.Ring,hue,0,1.56-i*.58,0,0,1.42-.19*i,.34,.24,0,-1.28,.14,.03*i);
        if (profile.formKey.endsWith('meteor')) orb(.7,0xff631c,0,1.65);
        break;
      case 'kaido':
        if (form === 'kaido_dragon_flame') {
          flames(hue,0xffde47,9);
          radial(low ? 4 : 6, (a, i) =>
            bolt(a, i % 2 === 0 ? 0xa855f7 : 0xc084fc, 3.05, 1.15 * cos(a), 1.15 * sin(a))
          );
        } else {
          cut(-sign*1.1,0x5523a3,2.18);
          radial(form === 'kaido_hybrid_haki' ? 5 : 3,a => bolt(a));
        }
        break;
      case 'bigmom_soul':
        draw(Shape.Flame,0xff5b09,-.62,-.52,0,.45,.54,2.26,.48);
        bolt(-.66,0xffdd36,2.26,.54);
        cut(tilt,0xff8cce);
        break;
      case 'lucci_cp0':
        for (let i=-1;i<=1;i++) cut(tilt,0xffb02d,1.48,i*.32);
        if (big) ring(1.3,0xf6ebe2);
        break;
      case 'loki_elbaf':
        bolt(PI,0xc275ff,3.14,0,2.82); spikes(5,0x965bfa,1.75,.19);
        break;
      case 'sengoku_buddha':
        ring(1.46); radial(low ? 5 : 9,a => draw(Shape.Petal,0xffac0a,0,0,0,a,.28,1.28,.18));
        break;
      case 'shanks_crimson':
        cut(tilt,0xec002b,2.45); cut(tilt,0x280317,2.26,.15,.024); bolt(-tilt,0xe00030);
        break;
      case 'garp_fist':
        ring(1.12,0x249aff); spikes(low ? 4 : 8,hue,1.72,.12);
        break;
      case 'whitebeard_quake':
        orb(.62,0xdefaff); radial(low ? 5 : 8,(a,i) => bolt(a,hue,i%2 ? 1.6 : 2.43));
        break;
      case 'blackbeard_dark':
        draw(Shape.Vortex,0x370868,0,0,0,tilt,1.78,1.66,.48);
        orb(.94,0x0d0418);
        if (profile.formKey.includes('dual')) bolt(-1.15,0xb0faff);
        break;
      case 'rayleigh_dark':
        cut(.08*sign,0xffe8a1,2.26); cut(1.45,0xa3e7ff,1.44,0,.082);
        break;
      case 'roger_king':
        cut(tilt,0xef233c,2.47); cut(tilt,0x09090b,2.25,.14,.018);
        wings(2,0xff593d,0xe60024); bolt(-tilt,0xef233c,2.5);
        break;
      default: hero satisfies never;
    }
  }

  /**
   * Empowered follow-up strike (the Q/E/R "follow" band): a slash wave that reaches the
   * follow-up's full range in its element colour, clearly heavier than a basic swing.
   * Call once per follow-up hit. `at` is the hero for line/area kinds and the impact point
   * for burst, slam and shadow.
   */
  empowered(hero: FighterId, profile: FormSyncProfile, kind: string, at: Vector3, yaw: number,
            range: number, radius: number, color: number, hit = 0, low = false) {
    const emphasis = this.focus(at, 1.6);
    if (emphasis < 0) return;
    const edge = strikeColor(hero, profile);
    const style = strikeStyle(hero, profile, color);
    const sx = this.sparks;
    const fx = sin(yaw), fz = cos(yaw);
    const gain = 1.15*(.85+.15*emphasis);
    const p = _at.set(at.x, Math.max(.1, at.y)+1.15, at.z);
    const roll = (hit%2 ? .16 : -.16)*(HERO_STROKES[hero][2] >= 0 ? 1 : -1);
    const wave = (span: number, travel: number, life: number, turn = 0, delay = 0, g = gain) => {
      this.emit(p, yaw+turn, 1, Shape.Crescent, color, 0, 0, .35, roll, span, .3, span*.42, 0, 0, travel, delay, life, g);
      this.emit(p, yaw+turn, 1, Shape.Crescent, 0xfff8e6, 0, .04, .42, roll, span*.82, .12, span*.36, 0, 0, travel, delay+.012, life*.9, g*.9);
    };
    switch (kind) {
      case 'nova': case 'spin': {
        const n = low ? 4 : 6;
        for (let i = 0; i < n; i++) wave(1.1+radius*.25, radius*1.6, .3, i*2*PI/n+hit*.5, i*.008, gain*.85);
        sx.emit(Spark.Ring, p, 0, 0, 0, .34, color, radius*1.05, gain);
        sx.emit(Spark.Star, p, 0, 0, 0, .2, style.accent, 1.3, gain);
        sx.spray(Spark.Streak, p, low ? 6 : 12, color, edge, 15, .24, .26, 0, 0, 0, 1, gain, 4, 3);
        break;
      }
      case 'burst': case 'slam': case 'shadow': case 'chain':
        strikeImpact(sx, style, p, yaw, roll, color, kind === 'chain' ? 2 : 3, 1, low);
        if (kind === 'shadow') {
          wave(1.6, .6, .3, .8); wave(1.6, .6, .3, -.8, .04);
        } else if (kind !== 'chain') {
          sx.emit(Spark.Ring, p, 0, 0, 0, .4, color, radius*1.15, gain, .03);
          sx.emit(Spark.Flash, p, 0, 0, 0, .16, color, radius*.55, gain);
          sx.spray(Spark.Streak, p, low ? 5 : 10, color, 0xffffff, 13, .26, .32, 0, 1.4, 0, .9, gain, 14, 2.5);
        }
        break;
      default: {
        // reach, cleave, wave, pierce, dash: a forward wave out to the full range.
        const cleave = kind === 'cleave';
        const thrust = kind === 'pierce' || kind === 'reach' || kind === 'dash';
        const span = cleave ? Math.max(2.2, range*.42) : thrust ? .9+radius*.55 : 1.3+radius*.7;
        const travel = cleave ? range*.35 : range*.92;
        wave(span, travel, cleave ? .3 : .34);
        if (kind === 'wave' && !low) {
          wave(span*.86, travel*.9, .34, 0, .05, gain*.55);
          wave(span*.72, travel*.8, .34, 0, .1, gain*.32);
        }
        sx.emit(Spark.Flash, p, 0, 0, 0, .14, color, .9, gain);
        sx.emit(Spark.Glint, p, 0, 0, 0, .2, 0xffffff, 1.1, gain, 0, 0, 0, 0, 2);
        // Rushing speed lines along the cut, then a burst where the wave ends.
        const speed = travel/.3;
        for (let i = 0; i < (low ? 3 : 6); i++) {
          const o = (i/2.5-1)*span*.5;
          _probe.set(p.x+fz*o, p.y+(i%3-1)*.22, p.z-fx*o);
          sx.emit(Spark.Streak, _probe, fx*speed, 0, fz*speed, .3, i%2 ? 0xffffff : color, .32, gain, i*.01, .8, 1.2);
        }
        _probe.set(p.x+fx*travel, p.y, p.z+fz*travel);
        sx.emit(Spark.Star, _probe, 0, 0, 0, .2, style.accent, 1.2, gain, .22);
        sx.emit(Spark.Ring, _probe, 0, 0, 0, .26, color, 1.2, gain*.8, .24);
        if (style.element === 'fire') sx.spray(Spark.Ember, p, low ? 4 : 8, style.accent, color, 5, .14, .45, fx*1.5, .8, fz*1.5, .8, gain, -3, 1.5);
        else if (style.element === 'lightning') sx.mark(Spark.Bolt, _probe, fx, .2, fz, .2, style.accent, 1.4, 1.3*gain, .2, .4);
        else if (style.element === 'ice') sx.spray(Spark.Shard, _probe, low ? 4 : 7, style.accent, color, 7, .18, .34, 0, .6, 0, 1, gain, 10, 3, 14);
        else if (style.element === 'haki') sx.mark(Spark.Bolt, _probe, fz, .5, -fx, .2, 0xff1e3c, 1.3, -1.3*gain, .2, .4);
      }
    }
  }
}
