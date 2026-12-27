import { SKY_RAIN } from '../../../../shared/skyRain';
import type { MouseRoute } from '../../../../shared/mouseCombos';
import { comboCue } from './comboCues';
import type { FighterId } from '../../../../shared/economyCatalog';
import type { FollowBand, FollowKind } from '../../../../shared/followUps';
import { AnimeFx, type Rider } from './AnimeFx';
import { Stroke } from './arcs';
import { Line } from './bolts';
import { brushOf, type Tone } from './brushes';
import { about, Cast, rnd, TAU, type CastSpec, type Slot, type Spot } from './cast';
import { plough,
  after, all, arcBolt, as, beam, bite, blink, breath, cage, cloud, coil, cross, dash, donuts, flurry, grow, guard, gust, hands, hole, iai, jabs, kamusari, kicks, meteor, parry, pillar, pound, punch, quake, rain, roar,
  room, rubble, rush, scatter, send, shots, slam, slash, spears, spikes, spin, stand, storm, strike, strings, sun, tide, torrent, twister, vines, volley, warp, wave, zap, type Cue, sunder, stormway,
} from './moves';
import { Puff } from './puffs';
import { Mark } from './ground';
import { chainOf } from './heroChains';
import { hawk } from './hawk';
import { kyutoryu, oniGiri, rashomon, sonson, tatsumaki, toraGari } from './santoryu';
import { signOf } from './heroSigns';
import { stepOf } from './heroSteps';
import { rampOf } from './ramps';
import { Form, Shell } from './shells';
import { Stuff, type StuffKind } from './solids';
import { bind, stepOff, struck, turned, type Bond } from './signs';
import { Matter, type MatterKind, type SpiritName } from './spirits';
import { onTime, timing, ultimate, type UltSpec } from './ultimates';
import { union, type UnionShow } from './unions';

/** Q, W+Q, S+Q, E, W+E, S+E and R of one form. */
type Row = [Cue, Cue, Cue, Cue, Cue, Cue, Cue];
type Of = [StuffKind, Tone];

const ICE: Of = [Stuff.Ice, 'ice'], STEEL: Of = [Stuff.Metal, 'steel'], ROCKET: Of = [Stuff.Metal, 'redmetal'], HEART: Of = [Stuff.Candy, 'love'], LAVA: Of = [Stuff.Lava, 'magma'], SILK: Of = [Stuff.Glass, 'thread'];
const RAINBOW: Tone[] = ['thread', 'love', 'volt', 'leaf', 'sun'];

/** The same moves once the hero has awakened: larger, and with something more. */
const more = (row: Row, f: number, ...extra: (Cue | null)[]): Row => row.map((q, i) => { const e = extra[i] ?? null; return grow(f, e ? all(q, e) : q); }) as Row;

const nami: Row = [
  strike(3, 1.05), rush(zap(0.85)), all(guard(), zap(0.9)), warp(strike(1, 1.1)), all(arcBolt(4, 1.05), strike(2, 0.9)), strike(1, 1.35, { end: 1.25 }),
  all(strike(7, 1.5), after(0.45, pillar(1, 1.5, { shell: Shell.Volt }))),
];
const usopp: Row = [
  vines(9, 1.1), rush(shots(5, { kind: Puff.Leaf, size: 1.3 })), all(guard(), spikes(9, 1, { ring: true })), as('fire', send('bird', 1.5, { flap: 6 })),
  all(vines(5, 0.8), as('powder', shots(4, { size: 1.5, bow: 1 })), scatter(Puff.Skull, 6, 1.5, { end: 0.4 })), as('powder', shots(1, { size: 2.8, end: 1.4 })),
  all(send('hound', 2, { matter: Matter.Ghost, tone: 'leaf' }), as('quake', punch(1.4, { steam: false }))),
];
const robin: Row = [
  send('palm', 1.45, { n: 2, spread: 1.7 }), rush(flurry(6, 0.8, 'palm')), all(guard(), hands(8, 0.8, { end: 0.7 })), hands(2, 2, { giant: true }), hands(9, 0.95), slam(1.3, { body: 'palm' }),
  all(stand('demon', 2.1, { matter: Matter.Ghost, tone: 'orchid' }), after(0.1, hands(2, 2.3, { giant: true, end: 1.3 })), scatter(Puff.Petal, 20, 1.2, { end: 0 })),
];
const brook: Row = [
  all(jabs(8, 1.1), after(0.1, spikes(7, 0.9))), iai(1.1), spikes(10, 1.1, { ring: true }), all(roar(0.9), scatter(Puff.Skull, 8, 1.3), spikes(8, 0.9, { ring: true })),
  rush(cross(1.1), { body: 'bird' }), all(slash(1, { size: 1.3 }), after(0.05, spikes(5, 1.2))), all(iai(1.8), after(0.25, spikes(12, 1.4, { ring: true })), scatter(Puff.Note, 18, 1.3, { end: 0 })),
];
const jinbe: Row = [
  send('fist', 1.65), dash({ body: 'shark', size: 1.1 }), twister(0.95, { own: true, shell: Shell.Water }), shots(5, { size: 1.7, kind: Puff.Drop }), all(send('palm', 1.5), roar(0.9, { cone: true })), slam(1.3, { body: 'fist' }),
  all(tide(1.2, { body: 'shark' }), after(0.15, twister(1.5, { shell: Shell.Water, end: 1.2 }))),
];
const boa: Row = [
  all(spears(9, HEART, 1.05), scatter(Puff.Heart, 8, 1.1, { end: 0 })), rush(kicks(4)), all(guard(), scatter(Puff.Heart, 10, 1.2, { end: 0 })), all(scatter(Puff.Heart, 16, 1.6), roar(1, { cone: true })),
  warp(send('boot', 1.5)), slam(1.25, { body: 'boot' }), all(send('boot', 2.1, { boom: 1.2 }), scatter(Puff.Heart, 22, 1.7, { end: 0 }), after(0.3, rubble(0.8, 7))),
];
const law: Row = [
  all(room(1, { cuts: 5 }), slash(3)), warp(slash(2, { size: 1.1 })), all(room(0.85, { own: true }), guard({ shell: Shell.Glass })), all(room(0.7), iai(1.15)), all(room(0.8), arcBolt(2, 1.1)), all(room(0.7), cross(1.15)),
  all(room(1.4, { cuts: 5 }), after(0.12, pillar(1, 1.3, { shell: Shell.Light })), after(0.3, as('quake', quake(0.9)))),
];
const kizaru: Row = [
  warp(rain(12, 'light', 1, { wide: 1.4 })), warp(kicks(4, 1.05)), all(guard({ shell: Shell.Glass }), spin(1.1)), all(slash(2, { size: 1.4 }), wave(1, { size: 1.1 })), send('boot', 1.75), all(blink({ end: 0 }), after(0.1, slam(1.35, { body: 'boot' }))),
  rain(44, 'light', 1.1, { wide: 2.7, end: 1.4 }),
];
const akainu: Row = [
  send('fist', 2), rush(send('fist', 1.25)), all(guard({ shell: Shell.Flame }), spin(1.15, { shell: Shell.Flame })), send('hound', 1.65), rush(all(send('palm', 1.5), pillar(1, 0.9))), slam(1.4, { body: 'fist' }),
  rain(15, 'fist', 1.35, { wide: 2.5, end: 1.6 }),
];
const aokiji: Row = [
  spears(6, ICE, 1.35), rush(spikes(8, 0.9)), spikes(11, 1.15, { ring: true }), all(send('fist', 1.5), spikes(7, 0.9)), send('bird', 1.75, { flap: 4 }), slam(1.4, { body: 'fist' }),
  all(spikes(14, 1.7, { ring: true }), spikes(10, 1.5), cloud(1.3)),
];
const shanks: Row = [
  roar(1.2), iai(1.15), all(guard(), roar(0.85)), iai(1.4), wave(1, { size: 1.65 }), cross(1.3), hawk(1),
];
const garp: Row = [
  all(slam(1.45, { body: 'fist' }), rubble(0.8, 7)), rush(send('fist', 1.1)), all(guard(), slam(1.1, { own: true })), send('fist', 1.95), rain(9, 'fist', 1.15, { wide: 1.8 }), send('fist', 1.6), send('fist', 2.6, { boom: 1.15 }),
];
const roger: Row = [
  all(slash(2, { size: 1.35 }), wave(1, { size: 1.1, end: 0.6 }), roar(0.8, { cone: true })), iai(1.2), all(guard(), roar(0.9)), all(roar(1.6), strike(3, 0.9, { cloud: false, end: 0.5 })), rush(cross(1.45)), all(slam(1.3), wave(1, { size: 1.1 })),
  all(kamusari(1), roar(1.2)),
];
// One travelling edge. All colour layers share its centre and velocity.
const napoleon: Cue = c => {
  const f = c.field, r = Math.min(f.w1 || 10.4, f.long * .8);
  const travel = Math.min(.225, c.T * .55), y = c.y + 2.15;
  c.flare(1.9);
  c.at(c.T - travel, () => {
    const speed = (f.long - r) / (travel + .04);
    const rim = { roll: -.19, draw: .14, hold: .8, vx: c.dx * speed, vz: c.dz * speed };
    c.blade(f.x, y, f.z, c.yaw, r*.66, r, 3.08, travel+.065,
      { ...rim, tone: 'love', kind: Stroke.Flame, width: .94 });
    c.fx.arc(Stroke.Ink, 'soot', f.x, y+.04, f.z, c.yaw, r*.62, r*.93, 3.02, travel+.065,
      { ...rim, width: .53 });
    c.fx.arc(Stroke.Blade, 'sun', f.x, y+.09, f.z, c.yaw, r*.67, r*1.015, 3.08, travel+.065,
      { ...rim, width: .21, power: 1.55 });
    // A thick electrified spine behind the hot edge, with a low flame wake.
    c.fx.arc(Stroke.Volt, 'love', f.x, y+.13, f.z, c.yaw, r*.64, r*.965, 3.06, travel+.07,
      { ...rim, width: .59, power: 1.25 });
    c.fx.arc(Stroke.Flame, 'love', f.x, y-.55, f.z, c.yaw, r*.62, r*.91, 2.95, travel+.1,
      { ...rim, width: .9, vx: rim.vx*.87, vz: rim.vz*.87, power: .95 });
    for (const side of [-1, 1]) for (let i=0; i<9; i++) {
      const u = i/9, d = u*(f.long-r*.4), w = side*r*(.44+.48*u);
      const x = f.x+c.dx*d+c.dz*w, z = f.z+c.dz*d-c.dx*w;
      c.at(c.age+travel*u, () => {
        c.dust(x,z,1.15);
        c.shed(x, y*.5, z, -c.dx*7+c.dz*side*4, 4+i*.5, -c.dz*7-c.dx*side*4, 1.1);
        c.bolt(x, c.floor(x,z)+.15, z, x+c.dx*4, y+1.4, z+c.dz*4, .24,
          i%3 ? 'love' : 'goldvolt', { life: .22, stray: 1.35 });
      });
    }
  });
  c.at(c.T, () => c.boom(c.tx, c.ty+1.45, c.tz, 3.05, 'cut'));
};
const bigmom: Row = [
  all(wave(1, { size: 1.9, v: 30 }), roar(1.1, { cone: true })), as('goldvolt', rush(zap(0.95))), as('sun', all(guard({ shell: Shell.Flame }), spin(1.3, { shell: Shell.Flame }))), as('sun', sun(1.35)), as('goldvolt', strike(4, 1.35)), all(slash(1, { size: 1.6 }), slam(1.45)),
  all(torrent(1.7, { mouth: false, volt: 'goldvolt' }), as('goldvolt', strike(4, 1.4, { end: 0.5 }))),
];
const demon = (size = 1.6): Cue => stand('demon', size);
const asura = (f: number): Row => [
  all(demon(2.1 * f), iai(1.7 * f), sonson(1.05 * f)), all(demon(1.9 * f), wave(3, { size: 1.95 * f, fan: 0.16, great: 1.55, trio: true })), all(demon(1.9 * f), tatsumaki(1.1 * f, true)), all(demon(2.1 * f), kyutoryu(5, 1.06 * f)), as('fire', oniGiri(1.1 * f)), all(warp(slash(1, { size: 1.6 * f })), kyutoryu(3, 1.05 * f)),
  all(demon(2.6 * f), slash(3, { size: 1.5 * f }), sunder(1.1 * f, { cuts: 7 })),
];
const monster: Row = [
  flurry(8, 1.4, 'hoof'), rush(slam(1.6), { size: 1.3 }), roar(1.5), send('hoof', 2), slam(1.9, { body: 'hoof' }), slam(1.7, { own: true }), all(roar(1.2), slam(2.1, { n: 2, body: 'hoof' })),
];

// Catch the bolt while rising, hurl it from the throwing hand, then let the
// return stroke fork down into the same world point. Never track the camera.
const kaminari: Cue = c => {
  const {fx}=c, k=Math.min(1.6,c.k);
  const x=c.s.to.x, z=c.s.to.z, g=c.floor(x,z), y=g+1.12;
  // A brief corona at the chosen point remains visible when the hand leaves the frame.
  if (!c.s.kaminariWindup) fx.mark(Mark.Rays,'volt',x,g,z,1.6*k,.48,c.T+.08);
  const compact=c.s.size!==undefined;
  c.each(compact?1:3,0,c.T*.74,()=>{
    const h=c.hand();
    c.bolt(h.x-c.dx*1.7,h.y+8*k,h.z-c.dz*1.7,h.x,h.y,h.z,.24*k,'volt',{life:.21,stray:.76});
    c.hoop(h.x,h.y,h.z,.66*k,'goldvolt',.19,{kind:Stroke.Volt,width:.16});
  });
  if (c.s.kaminariWindup) return;
  c.at(c.T,()=>{
    const h=c.hand(), sy=Math.max(h.y,c.y+1.6);
    const flight=compact ? .06 : Math.min(1.4,Math.max(.04,(Math.hypot(x-h.x,y-sy,z-h.z)-2.45)/38));
    const life=flight+.23;
    fx.line(Line.Bolt,'volt',h.x,sy,h.z,x,y,z,.44*k,life,
      {stray:1.27,jumps:13,reach:flight/life,hold:flight/life,tip:.8});
    fx.line(Line.Bolt,'goldvolt',h.x,sy,h.z,x,y,z,.14*k,life,
      {stray:.38,jumps:17,reach:flight/life,hold:flight/life,tip:.8});
    c.at(c.age+flight,()=>{
      const height=compact?8:24;
      for(const side of [-1,1]){
        const delay=side<0?0:.082;
        c.bolt(x+side*2.6,g+height,z-side*1.6,x,g+.15,z,.62*k,side<0?'volt':'violetvolt',
          {life:.44,stray:2.74,delay});
        c.bolt(x,g+height*.36,z,x+side*2.65*k,g+.26,z+1.15,.19*k,'goldvolt',
          {life:.27,stray:.82,delay});
      }
      c.crawl(compact?3:6,x,y,z,3.4*k,'volt',.16*k);
      fx.mark(Mark.Rift,'volt',x,g,z,.55,3.2*k,.6);
      c.hoop(x,g+.24,z,2.62*k,'goldvolt',.34,{kind:Stroke.Volt,width:.22});
      c.boom(x,y,z,1.27*k,'volt');
    });
  });
};

const MOVES: Record<FighterId, Row[]> = {
  // The straw hats before and after the two years.
  luffy: [
    [flurry(18, 0.8, null), rush(punch(1.15)), spin(1.2), punch(1.4), punch(1.2, { twist: true }), slam(1.15), all(flurry(24, 0.9, null, { end: 1.4 }), twister(1.1, { end: 0 }))],
    [flurry(24, 0.8, null), rush(punch(1.1)), slam(1.2), punch(1.15, { n: 2 }), punch(1.45), spin(1.25), flurry(36, 1, null, { end: 1.6 })],
    [flurry(9, 1.35, null), punch(1.9), slam(1.75), punch(2), spin(1.7), punch(1.8, { twist: true }), punch(2.2)],
  ],
  luffy_post_ts: [
    [flurry(18, 0.8, null), rush(punch(1.1)), spin(1.25), punch(1.3, { twist: true }), punch(1.55), slam(1.25), as('redhawk', all(punch(1.8), send('bird', 1.7, { matter: Matter.Flame, tone: 'fire', flap: 5, boom: 0.6 })))],
    [flurry(24, 0.8, null), as('redhawk', rush(punch(1.15))), slam(1.45), as('redhawk', punch(1.55, { twist: true })), punch(1.5, { n: 2 }), punch(1.45, { twist: true }), as('redhawk', flurry(34, 1, null, { end: 1.7 }))],
    [flurry(9, 1.4, null), punch(2), as('goldvolt', slam(1.8)), as('gear4', punch(2)), as('goldvolt', all(punch(1.9), arcBolt(2, 1.2))), as('gear4', punch(1.8, { twist: true })), as('gear4', punch(2.2, { n: 2 }))],
    [flurry(14, 1.15, null), punch(2), punch(1.8, { n: 2 }), slam(1.3, { n: 2 }), punch(2.3), as('redhawk', punch(1.9)), punch(2.5)],
    [flurry(18, 1.05, null), spin(1.7), all(send('fist', 1.8, { from: 'floor' }), rubble(0.8, 6)), punch(2), kaminari, slam(2.1), all(punch(2.6), as('gear4', roar(1.3)))],
  ],
  zoro: [
    [wave(2, { size: 2, great: 1.6, trio: true }), oniGiri(1), tatsumaki(1), toraGari(1), all(iai(1.8), sonson(1)), rashomon(1), all(spin(1.6), send('tiger', 2), sunder(1.05))],
    asura(1),
    [all(send('bird', 2.6, { flap: 5 }), wave(2, { size: 2.2, great: 1.75, trio: true })), all(dash({ body: 'bird', size: 1.4, flap: 5, end: 0 }), kyutoryu(4, 1)), tatsumaki(1.15), all(iai(2), sonson(1.1)), all(send('dragon', 2.5), rashomon(1.08)), all(kyutoryu(3, 1.08), after(0.18, rashomon(1.12))), all(demon(2.4), send('dragon', 2.6), sunder(1.15, { cuts: 6 }))],
  ],
  zoro_pre_ts: [
    [wave(1, { size: 2, great: 1.6, trio: true }), oniGiri(0.96), tatsumaki(0.95), toraGari(0.96), as('fire', oniGiri(1)), rashomon(0.96), all(spin(1.5), sunder(1))],
    [wave(4, { size: 1.8, gap: 0.09, great: 1.45, trio: true }), all(iai(1.4), oniGiri(0.92)), tatsumaki(1, true), all(iai(1.8), sonson(1)), kyutoryu(3, 1), all(send('bird', 2, { flap: 5 }), wave(3, { size: 1.4, fan: 0.24, great: 1.15, trio: true })), as('fire', all(iai(1.6), send('dragon', 2.4, { from: 'back' }), sunder(1.05)))],
    asura(0.95),
  ],
  sanji: [
    [kicks(6, 1.05, 1.1), rush(slam(1.15, { body: 'boot' })), spin(1.3), send('boot', 1.6), slam(1.35, { body: 'boot' }), all(spin(1.1), kicks(3)), all(kicks(16, 1.2, 1.5), spin(1.2))],
    [kicks(10, 1.05), send('boot', 1.65), all(cross(1.3), after(0.06, slash(2, { flat: true }))), all(pillar(1, 1.15), kicks(5, 1.1)), slam(1.5, { body: 'boot' }), rush(slam(1.35, { body: 'boot' })), all(kicks(10, 1.2), pillar(5, 1.2))],
    [kicks(9, 1.1), warp(kicks(5, 1.1)), twister(1.25, { own: true, shell: Shell.Flame }), kicks(14, 1.15, 1.2), all(pillar(3, 1.1), kicks(5, 1.1)), rush(send('boot', 1.65)), all(kicks(18, 1.25), after(0.3, pillar(1, 1.8)))],
  ],
  sanji_pre_ts: [
    [kicks(6), rush(kicks(4)), spin(1.25), send('boot', 1.55), send('boot', 1.6, { from: 'floor' }), slam(1.25, { body: 'boot' }), all(kicks(18, 1.5, 1.9), spin(1.6), after(0.3, slam(1.7, { body: 'boot' })))],
    [kicks(9), rush(kicks(4, 1.05)), spin(1.35, { shell: Shell.Flame }), send('boot', 1.85), slam(1.6, { body: 'boot' }), all(slam(1.25, { body: 'boot' }), pillar(1, 0.9)), all(send('boot', 2.2, { boom: 1.1 }), after(0.25, pillar(3, 1.1)))],
  ],
  nami_pre_ts: [
    [all(as('fire', shots(2, { kind: Puff.Bubble, size: 1.2 })), after(0.06, as('ice', shots(2, { kind: Puff.Bubble, size: 1.2 }))), after(0.12, as('goldvolt', shots(2, { kind: Puff.Bubble, size: 1.2 })))), all(blink({ end: 0 }), cloud(0.8, { own: true })), as('water', cloud(1.15, { own: true })), twister(1.05, { run: true }), as('goldvolt', strike(2, 1.05)), as('goldvolt', all(slash(1, { size: 1.1 }), arcBolt(1))), twister(1.9, { run: true })],
    [as('goldvolt', shots(12, { kind: Puff.Bubble, size: 1.1 })), all(blink({ end: 0 }), cloud(1, { own: true }), as('orchid', scatter(Puff.Petal, 8, 0.9, { end: 0 }))), twister(1.15, { own: true }), as('goldvolt', strike(3, 1.1)), as('goldvolt', strike(5, 1.4)), as('goldvolt', all(zap(1.2), scatter(Puff.Bubble, 8, 1.2, { end: 0 }))), as('goldvolt', all(beam(1.7), stormway(1.1)))],
  ],
  nami_storm: [[...nami.slice(0, 6), all(strike(3, 1.5), stormway(1.25, { n: 8 }))] as Row, more(nami, 1.15, null, null, strike(2, 0.8, { cloud: false }), strike(2, 0.9), null, zap(1), null)],
  usopp_sogeking: [
    [shots(5, { size: 1.4, bow: 0.8, end: 1.15 }), all(dash({ end: 0 }), cloud(0.9, { own: true })), all(spikes(10, 0.6, { ring: true, of: STEEL }), cloud(0.8, { own: true })), as('fire', shots(4, { size: 1.6 })), as('quake', punch(1.35, { steam: false })), slam(1.7), all(gust(0.8), after(0.08, as('fire', shots(7, { size: 1.9, bow: 0.7, end: 1.3 }))))],
    [rain(10, 'rock', 0.9, { of: LAVA }), rush(shots(3, { size: 1.5 })), all(as('light', pillar(1, 0.9, { shell: Shell.Light })), cloud(1)), as('fire', shots(4, { size: 2.2, kind: Puff.Flame, bow: 0.5, end: 1.3 })), all(cloud(1.1, { own: true }), as('quake', punch(1.35, { steam: false }))), as('fire', pillar(5, 1.05)), as('fire', send('bird', 2.2, { flap: 6, boom: 1.1 }))],
  ],
  usopp_snipe: [usopp, more(usopp, 1.15, null, null, null, null, null, null, vines(9, 1.2))],
  chopper_pre_ts: [
    [flurry(12, 0.85, 'hoof'), rush(slam(1.05)), guard({ size: 1.25 }), send('hoof', 1.45), rush(all(jabs(5, 1.1, { kind: 'claw' }), scatter(Puff.Petal, 10, 0.9, { end: 0 }))), all(room(0.8), after(0.1, shots(3, { size: 1 }))), all(send('hoof', 2.5), after(0.1, cross(1.9)), after(0.2, slam(1.6)), scatter(Puff.Petal, 30, 1.5, { end: 0 }))],
    [all(flurry(14, 0.9, 'hoof'), scatter(Puff.Petal, 14, 1, { end: 0 })), rush(slam(1.2)), spin(1.25), all(send('hoof', 1.65), scatter(Puff.Petal, 12, 1.1, { end: 0 })), as('ice', cross(1.2)), roar(1.15), all(flurry(18, 1.05, 'hoof', { end: 1.5 }), scatter(Puff.Petal, 30, 1.3, { end: 0 }))],
    monster,
  ],
  chopper_monster: [
    [flurry(14, 0.8, 'hoof'), rush(jabs(4)), spin(1.25), all(send('hoof', 1.45), after(0.08, cross(0.95))), slam(1.35, { body: 'hoof' }), all(room(0.8), after(0.08, iai(1))), all(flurry(18, 1.05, 'hoof', { end: 1.5 }), scatter(Puff.Petal, 30, 1.3, { end: 0 }))],
    [rush(jabs(9, 1.15, { kind: 'claw' })), as('hoof', spikes(9, 1.15, { of: [Stuff.Rock, 'earth'] })), guard({ size: 1.35 }), all(jabs(5, 1.2, { kind: 'claw' }), as('sakura', scatter(Puff.Petal, 14, 1.1, { end: 0 }))), slam(1.55, { body: 'hoof' }), all(jabs(4, 1.4, { kind: 'claw' }), rubble(0.8, 6)), all(flurry(14, 1.05, 'hoof'), after(0.3, slam(1.6, { body: 'hoof' })))],
    more(monster, 1.1),
  ],
  robin_pre_ts: [
    [flurry(16, 0.75, 'palm'), warp(hands(4, 0.85)), all(guard(), hands(7, 0.75, { end: 0.6 })), hands(6, 0.9), hands(11, 0.95), hands(5, 0.75), hands(15, 1.15, { end: 1.4 })],
    [flurry(22, 0.85, 'palm'), rush(flurry(6, 0.85, 'palm'), { body: 'bird', matter: Matter.Flesh, tone: 'skin', flap: 6 }), all(guard(), as('thread', cage(0.6))), hands(4, 1.35), slam(1.7, { body: 'palm' }), hands(2, 1.6, { giant: true }), all(hands(14, 1.1), after(0.2, hands(2, 2.1, { giant: true, end: 1.3 })))],
  ],
  robin_bloom: [robin, more(robin, 1.12, demon(1.5), null, null, demon(1.6), null, demon(1.6), null)],
  franky_pre_ts: [
    [shots(14, { size: 1 }), send('fist', 1.3), spin(1.2), as('fire', breath(1.15)), slam(1.45, { body: 'fist' }), all(guard(), spikes(7, 0.8, { of: STEEL })), gust(1.6)],
    [flurry(18, 0.85, 'fist'), dash({ size: 1.35, end: 1.1 }), guard({ size: 1.35 }), as('fire', breath(1.4)), slam(1.75, { body: 'fist' }), slam(1.6, { n: 2 }), gust(2)],
  ],
  franky_cyborg: [
    [send('fist', 1.35, { n: 2, spread: 1.1 }), rush(as('laser', beam(0.6))), spears(7, ROCKET, 1.1, { bow: 1 }), gust(1.3), all(as('fire', shots(2, { size: 2 })), slam(1.35, { body: 'fist' })), send('fist', 1.65), as('laser', beam(1.6))],
    [as('metal', spears(12, ROCKET, 1.2, { bow: 1 })), as('metal', dash({ size: 1.35, end: 1.2 })), all(spin(1.25), shots(8)), gust(1.6), as('metal', slam(1.75, { body: 'fist' })), as('metal', flurry(9, 1, 'fist')), beam(1.5, { n: 2 })],
    [send('fist', 1.95), all(guard(), dash({ size: 1.5, end: 1.2 })), slam(1.75), slash(1, { size: 1.42, end: 0.63 }), slam(2), as('laser', beam(1.4, { mouth: true })), as('laser', beam(2))],
  ],
  brook_pre_ts: [
    [jabs(10, 1.05), iai(1.05), all(roar(0.8), scatter(Puff.Note, 16, 1.3)), beam(0.7, { life: 0.3 }), rush(slash(2, { size: 1.1 }), { body: 'bird' }), cross(1.1), all(iai(1.5), sunder(0.9, { cuts: 4 }), scatter(Puff.Note, 16, 1.2, { end: 0 }))],
    [jabs(16, 1.1), dash({ end: 0.9 }), all(spin(1.3), scatter(Puff.Note, 16, 1.2, { end: 0 })), all(jabs(8, 1.1), scatter(Puff.Note, 12, 1.2, { end: 0 })), all(slam(1.3), slash(1, { size: 1.4 })), iai(1.35), all(iai(1.8), sunder(1, { cuts: 5 }), scatter(Puff.Note, 26, 1.4, { end: 0 }))],
  ],
  brook_soul: [brook, more(brook, 1.14, null, null, scatter(Puff.Skull, 6, 1.2, { end: 0 }), null, null, null, stand('demon', 1.8))],
  jinbe_tide: [jinbe, more(jinbe, 1.14, null, null, null, null, null, tide(0.9, { quiet: true }), null)],
  boa_empress: [boa, more(boa, 1.14, null, null, as('crimson', roar(0.8)), null, null, null, null)],
  law_surgeon: [law, more(law, 1.14, null, null, null, zap(0.8), zap(0.9), null, null)],

  // Marines and other powers.
  smoker_white: [
    [send('fist', 1.35, { n: 2 }), dash({ size: 1.25 }), twister(1.15), send('snake', 1.55), slam(1.35), jabs(4, 1.3), cloud(1.9)],
    [flurry(12, 1, 'fist'), warp(dash({ size: 1.3 }), 0.1), twister(1.4, { own: true }), send('snake', 1.55, { n: 2, spread: 2 }), slam(1.65), all(cloud(1.2), slam(1.3)), all(cloud(1.6), twister(1.8, { body: 'snake' }))],
  ],
  ace_flame: [
    [shots(12, { size: 1.1 }), dash({ size: 1.25 }), twister(1.2, { shell: Shell.Flame }), send('fist', 1.8), cross(1.4), shots(2, { size: 2.2, end: 1.1 }), all(send('fist', 2, { boom: 1.2 }), after(0.28, pillar(5, 1.1)))],
    [all(scatter(Puff.Glint, 20, 1.1, { end: 0 }), after(0.14, shots(8, { size: 1 }))), warp(spin(1.2, { shell: Shell.Flame })), pillar(6, 1.05), all(scatter(Puff.Glint, 18, 1.1, { end: 0 }), after(0.16, pillar(3, 1.1))), spears(2, LAVA, 2.1), pillar(1, 1.7), all(scatter(Puff.Glint, 34, 1.3, { end: 0 }), after(0.16, pillar(7, 1.2)))],
    [flurry(12, 1.15, 'fist'), dash({ size: 1.5, end: 1.25 }), spin(1.65, { shell: Shell.Flame }), send('fist', 2.2), pillar(2, 1.5), sun(1.15), sun(1.95)],
  ],
  enel_god: [
    [arcBolt(4, 1.1), blink({ end: 0.95 }), zap(1.25), send('bird', 1.6, { flap: 7 }), all(strike(1, 1.5), after(0.04, pillar(1, 1.2, { shell: Shell.Light }))), as('gold', all(jabs(3, 1.2), slam(1.1))), all(strike(4, 1.7), stormway(1.35, { n: 9 }))],
    [arcBolt(6, 1.15), all(blink({ end: 0 }), after(0.18, guard()), after(0.2, arcBolt(1, 1.2))), all(cloud(1.2, { own: true }), zap(1.1)), send('hound', 1.5), send('dragon', 1.9), pillar(1, 1.7, { shell: Shell.Volt }), all(sun(1.9, { tone: 'storm' }), strike(5, 1.6))],
    [arcBolt(8, 1.25), all(blink({ end: 0 }), strike(1, 1.4)), zap(1.8), all(strike(2, 2), after(0.04, pillar(1, 1.6, { shell: Shell.Light }))), all(send('dragon', 1.7), after(0.1, send('bird', 1.5, { flap: 7 }))), slam(1.75, { body: 'palm' }), all(demon(2.3), sun(2.1, { tone: 'storm' }), strike(6, 1.7))],
  ],
  magellan_venom: [
    [shots(5, { size: 1.6, kind: Puff.Bubble, bow: 0.8 }), dash({ size: 1.3 }), cloud(1.25, { own: true, skull: true }), send('dragon', 1.35, { n: 3, spread: 1.6 }), shots(1, { size: 3.4, kind: Puff.Bubble, bow: 1, end: 1.6 }), slash(1, { size: 1.6 }), all(tide(1.2), send('dragon', 1.5, { n: 3, spread: 1.9 }))],
    [wave(3, { size: 1.25 }), dash({ size: 1.45, end: 1.2 }), all(guard(), cloud(1.4, { own: true })), send('dragon', 1.6, { n: 3, spread: 1.7 }), all(demon(1.9), slam(1.5)), send('fist', 2.05), all(demon(2.4), slam(1.9, { body: 'fist' }), cloud(1.4, { skull: true }))],
  ],
  marco_phoenix: [
    [send('bird', 1.55, { flap: 8 }), rush(jabs(4, 1.15, { kind: 'claw' })), all(spin(1.4), scatter(Puff.Feather, 12, 1.1, { end: 0 })), all(send('boot', 1.5), roar(0.9, { cone: true })), rush(slam(1.35), { body: 'bird', flap: 8 }), jabs(6, 1.25, { kind: 'claw' }), send('bird', 2.2, { flap: 8, boom: 1.1 })],
    [send('bird', 1.35, { n: 3, spread: 1.8, flap: 8 }), rush(jabs(5, 1.2, { kind: 'claw' }), { body: 'bird', flap: 8 }), twister(1.25, { own: true, shell: Shell.Flame }), all(send('boot', 1.7), roar(1.1, { cone: true })), slam(1.65, { body: 'boot' }), all(guard(), scatter(Puff.Feather, 14, 1.2)), all(send('boot', 2.1), roar(1.4, { cone: true }), stand('bird', 2, { flap: 5 }))],
    [jabs(12, 1.35, { kind: 'claw' }), dash({ body: 'bird', size: 1.5, flap: 8, end: 1.1 }), all(twister(1.5, { shell: Shell.Flame }), scatter(Puff.Feather, 12, 1.2, { end: 0 })), send('boot', 1.95), all(slam(1.7, { body: 'bird' }), after(0.12, pillar(1, 1.3))), scatter(Puff.Feather, 22, 1.7), all(stand('bird', 2.7, { flap: 5 }), pillar(1, 2), scatter(Puff.Feather, 30, 1.6, { end: 0 }))],
  ],
  doflamingo_string: [
    [strings(5, { tones: RAINBOW, size: 1.15 }), rush(strings(5, { fall: true })), shots(6, { size: 1.05 }), as('fire', all(strings(3, { tones: ['fire', 'sun', 'fire'], size: 1.35 }), slash(1, { size: 1.35 }))), all(strings(7, { fall: true, end: 0.7 }), cage(0.6)), strings(5, { fall: true, size: 1.35 }), as('fire', all(strings(9, { tones: ['fire', 'sun', 'magma'], size: 1.7, end: 1.4 }), sunder(1, { n: 1, cuts: 4 })))],
    [all(slash(5, { size: 1.15 }), strings(5, { end: 0 })), warp(cross(1.15)), cage(0.95), spikes(11, 1.25, { of: SILK }), all(wave(3, { size: 1.35 }), spikes(8, 1.1, { of: SILK })), all(cage(0.9), strings(7, { fall: true })), cage(1.55)],
    [strings(9, { tones: RAINBOW, size: 1.25 }), rush(strings(5, { tones: RAINBOW, size: 1.2 })), twister(1.35, { shell: Shell.Threads }), rain(22, 'lance', 0.95, { of: SILK }), all(cage(1), spikes(11, 1.4, { of: SILK })), cross(1.55), strings(16, { fall: true, size: 1.7, end: 1.6 })],
  ],
  kizaru_light: [kizaru, more(kizaru, 1.14, null, null, zap(0.9), null, beam(0.7, { life: 0.3 }), null, pillar(1, 1.6, { shell: Shell.Light }))],
  akainu_magma: [akainu, more(akainu, 1.14, null, null, null, null, null, pillar(3, 0.9), pillar(5, 1))],
  aokiji_frost: [aokiji, more(aokiji, 1.14, null, null, null, null, spikes(8, 0.9), spikes(8, 1, { ring: true }), null)],
  katakuri_mochi: [
    [rain(8, 'boot', 1.15, { wide: 1.6 }), warp(jabs(5, 1.1)), tide(1), all(spears(1, [Stuff.Metal, 'iron'], 2.6, { end: 1.2 }), roar(0.8, { cone: true })), as('redhawk', send('fist', 1.6)), slam(1.55, { body: 'fist' }), all(donuts(4, 1.3, { iron: true }), after(0.36, slam(1.7, { body: 'fist' })))],
    [donuts(4, 1.1, { iron: true }), warp(donuts(2, 1.1, { iron: true })), all(guard(), spikes(8, 1.1, { ring: true, of: [Stuff.Candy, 'mochi'] })), donuts(2, 1.6, { iron: true }), slam(1.65, { body: 'fist' }), rain(8, 'fist', 1.15, { wide: 1.6 }), donuts(7, 1.5, { iron: true })],
    [rain(10, 'fist', 1.3), dash({ body: 'ring', size: 1.4, end: 1.1 }), roar(1.45), send('ring', 1.8, { spin: 9 }), slam(1.7, { body: 'fist', n: 2 }), spears(3, [Stuff.Metal, 'iron'], 2.2), all(roar(1.4), donuts(5, 1.4, { iron: true }), after(0.4, slam(2.1, { body: 'fist' })))],
  ],
  fujitora_gravity: [
    [hole(1.15), iai(1.25), all(guard(), spin(1.15)), send('tiger', 1.75), hole(1.45), rubble(1.15), send('tiger', 2.4, { boom: 1.15 })],
    [rain(8, 'rock', 1.15, { of: LAVA }), rush(rubble(0.95, 7)), hole(1.35, { own: true }), meteor(1.25, { n: 2 }), hole(1.75), wave(1, { size: 1.6 }), meteor(1.4, { n: 5 })],
    [rubble(1.45, 12), iai(1.6), hole(1.65, { own: true }), send('tiger', 2.15), rubble(1.75, 14), all(hole(1.3), after(0.2, slam(1.6))), meteor(2.7)],
  ],
  kaido: [
    [rush(slam(1.45), { size: 1.3 }), wave(1, { size: 1.5 }), slam(1.45, { own: true }), as('fire', torrent(1)), all(slam(1.75), zap(1.1)), slam(1.5, { n: 2 }), all(slam(2.1), strike(5, 1.6), roar(1.3))],
    [torrent(1.25), dash({ body: 'dragon', size: 1.5 }), pillar(7, 1.05), as('windcut', wave(5, { fan: 0.22, size: 1.2 })), as('storm', twister(1.7, { run: true })), as('windcut', all(wave(2, { size: 1.3 }), twister(1.2))), torrent(1.6)],
    [rush(slam(1.75), { size: 1.5 }), as('fire', send('dragon', 1.35, { n: 4, spread: 1.5 })), as('windcut', wave(4, { fan: 0.24, size: 1.25 })), as('storm', twister(1.5, { body: 'dragon' })), rush(all(slam(1.7), zap(1.2)), { size: 1.4 }), rain(10, 'rock', 1.15, { of: LAVA }), all(slam(2.2), strike(6, 1.8), roar(1.6))],
    [as('magma', torrent(1.4, { wide: 1.15 })), dash({ body: 'dragon', size: 1.8, end: 1.2 }), pillar(8, 1.2), all(slam(1.7), spin(1.3, { shell: Shell.Flame })), send('dragon', 2.1, { from: 'sky' }), spin(1.9, { shell: Shell.Flame }), all(torrent(1.8, { boom: 1.3 }), pillar(5, 1.2))],
  ],
  bigmom_soul: [[bigmom[0], bigmom[1], bigmom[2], bigmom[3], bigmom[4], bigmom[5], napoleon], more(bigmom, 1.12)],
  lucci_cp0: [
    [jabs(10, 1.1), warp(jabs(4, 1.1)), wave(2, { size: 1.2, kind: Stroke.Blade }), shots(5, { size: 1.1 }), all(punch(1.4, { steam: false }), roar(0.9, { cone: true })), all(guard(), after(0.08, jabs(3, 1.2))), all(wave(3, { size: 1.5, fan: 0.1, kind: Stroke.Blade }), sunder(1.05, { n: 5, kind: Stroke.Blade }))],
    [jabs(10, 1.25, { kind: 'claw' }), warp(jabs(4, 1.25, { kind: 'claw' })), all(send('bird', 1.2, { flap: 5, matter: Matter.Ghost, tone: 'saber' }), wave(1, { size: 1.7, kind: Stroke.Blade })), iai(1.25), all(punch(1.7, { steam: false }), roar(1.1, { cone: true })), rush(jabs(5, 1.3, { kind: 'claw' })), all(stand('hound', 2.3), jabs(8, 1.6, { kind: 'claw', end: 1.4 }), sunder(1.05, { kind: Stroke.Claw }))],
    [jabs(12, 1.35, { kind: 'claw' }), warp(shots(3, { size: 1.5 }), 0.12), wave(3, { size: 1.4, fan: 0.12 }), all(cross(1.3, { kind: Stroke.Claw }), arcBolt(1, 0.9)), all(punch(1.8, { steam: false }), roar(1.2, { cone: true })), warp(cross(1.4, { kind: Stroke.Claw })), all(send('hound', 2, { matter: Matter.Flame }), after(0.2, jabs(12, 1.7, { kind: 'claw', end: 1.5 })))],
  ],
  loki_elbaf: [
    [slam(1.15, { n: 3 }), all(spears(1, [Stuff.Metal, 'gold'], 2.6), arcBolt(1, 1.4)), spin(1.45), rush(slam(1.35)), all(slam(1.85), spikes(9, 1.2, { of: [Stuff.Rock, 'earth'] })), arcBolt(2, 1.5), all(strike(6, 1.8), after(0.35, slam(2)))],
    [slam(1.35, { n: 3 }), arcBolt(3, 1.55), twister(1.45, { own: true }), spears(3, [Stuff.Glass, 'goldvolt'], 2), all(slam(1.9), spikes(10, 1.3, { of: [Stuff.Rock, 'earth'] })), strike(3, 1.75), all(strike(5, 1.9), stormway(1.2), spikes(10, 1.3, { of: [Stuff.Rock, 'earth'] }))],
    [all(jabs(8, 1.5, { kind: 'claw' }), arcBolt(2, 1.1)), as('blackflame', rush(twister(1.3), { body: 'bird', flap: 6, size: 1.4 })), spin(1.85), all(rush(spikes(9, 1.3, { of: ICE })), as('blackflame', punch(1.4, { steam: false }))), slam(2), as('blackflame', beam(1.5, { mouth: true })), as('blackflame', all(torrent(1.5), strike(6, 1.8)))],
    [as('blackflame', all(torrent(1.1, { wide: 0.9, boom: 0.6 }), bite(1.25))), as('blackflame', dash({ body: 'dragon', size: 1.9, end: 1.3 })), as('blackflame', twister(1.8, { own: true, shell: Shell.Flame })), as('blackflame', torrent(1.4, { wide: 1.2 })), spikes(12, 1.8, { of: ICE }), all(spin(1.8), rain(9, 'bolt', 1.4)), as('blackflame', all(torrent(1.8, { boom: 1.3 }), strike(7, 2)))],
  ],
  sengoku_buddha: [
    [flurry(9, 1.05, 'palm'), rush(send('palm', 1.4)), roar(1.25), send('palm', 1.85), slam(1.65, { body: 'palm' }), all(guard(), punch(1.3, { steam: false })), all(send('palm', 2.4, { boom: 1.2 }), plough(1), roar(1.4))],
    [flurry(10, 1.5, 'palm'), rush(slam(1.9)), all(roar(1.6), pillar(1, 1.2, { shell: Shell.Light })), send('palm', 2.35), slam(2, { body: 'palm', n: 2 }), slam(2, { own: true }), all(roar(1.8), send('palm', 3, { boom: 1.2 }))],
  ],
  shanks_crimson: [shanks, [...more(shanks, 1.14, null, null, null, null, roar(0.9, { cone: true }), roar(0.8), null).slice(0, 6), hawk(1.08, { ride: true })] as Row],
  garp_fist: [garp, more(garp, 1.13, null, null, roar(0.9), null, null, roar(0.9, { cone: true }), roar(1.2))],
  whitebeard_quake: [
    [quake(1.2), rush(slash(1, { size: 1.6 })), spin(1.45), wave(1, { size: 1.7 }), all(slam(1.55, { body: 'fist', tone: 'skin', matter: Matter.Flesh }), quake(0.8)), quake(1.35), quake(1.6, { n: 2 })],
    [quake(1.15, { n: 3 }), rush(slam(1.65)), all(guard(), as('water', spin(1.55, { shell: Shell.Water }))), all(wave(1, { size: 1.9 }), rubble(0.9, 7)), quake(1.25, { tide: true }), quake(1.55), quake(1.75, { n: 2, tide: true })],
    [quake(1.2, { n: 4 }), iai(1.6), all(guard({ shell: Shell.Glass, size: 1.6 }), quake(1)), wave(2, { size: 1.8 }), all(slam(2), rubble(1.2)), slam(1.9, { own: true }), all(quake(2, { n: 3 }), rubble(1.5, 14))],
  ],
  blackbeard_dark: [
    [hole(1.25), all(hole(0.85), after(0.2, slam(1.2))), hole(1.35, { own: true, ball: false }), all(rubble(1.3), cloud(1)), all(hole(0.8), after(0.2, slam(1.5))), jabs(4, 1.7, { kind: 'claw' }), hole(2)],
    [all(hole(1.1), after(0.24, as('quake', quake(1.05)))), all(hole(0.9), after(0.2, as('quake', quake(1.15)))), all(hole(1.35, { own: true, ball: false }), after(0.24, as('quake', spin(1.5)))), all(send('fist', 1.6), as('quake', quake(1.2))), as('quake', all(slam(1.9), rubble(1))), as('quake', quake(1.6)), all(hole(1.95), after(0.34, as('quake', quake(1.7, { n: 2 }))))],
  ],
  rayleigh_dark: [
    [warp(slash(4, { size: 1.15 }), 0.12), iai(1.25), as('crimson', roar(1.25)), all(punch(1.3, { steam: false }), as('crimson', roar(0.8, { cone: true }))), all(wave(1, { size: 1.8 }), send('shark', 1.3, { matter: Matter.Ghost })), as('crimson', all(punch(1.2, { steam: false }), roar(0.9, { cone: true }))), all(sunder(1.1, { n: 1, cuts: 4 }), as('crimson', roar(1.3)))],
    [slash(7, { size: 1.35 }), iai(1.55), as('crimson', roar(1.75)), all(punch(1.5, { n: 2, steam: false }), as('crimson', roar(1, { cone: true }))), wave(2, { size: 1.9 }), as('crimson', cross(1.6)), all(as('crimson', roar(1.8)), sunder(1.15))],
  ],
  roger_king: [roger, more(roger, 1.14, null, null, null, zap(1.1), null, null, null)],
};
/** Arms hardened by Haki. The arms, what breaks at their corners and where the fists of a barrage come down: `turned` and `struck`. */
const skyRain: Cue = c => {
  c.flooded = true;
  const { x, z } = c.s.to, y = c.floor(x, z), r = c.s.radius ?? SKY_RAIN.radius;
  c.fx.mark(Mark.Wave, 'crimson', x, y, z, r * .28, r, c.T + .12);
  c.at(c.T, () => {
    c.pop(x, y + .55, z, 1.15);
    c.fx.mark(Mark.Rift, 'crimson', x, y, z, r * .82, r, c.D, { power: .68 });
  });
  c.each(3, c.T, c.D * .72, (i) => {
    c.fx.mark(Mark.Wave, i === 1 ? 'wind' : 'crimson', x, y, z, .68 * r, r, c.D * .4, { power: .87 });
    if (!c.fx.low) c.crawl(3, x, y + .48, z, r * .86, 'haki', .14);
  });
  c.at(c.T + c.D * (SKY_RAIN.waves - 1) / SKY_RAIN.waves, () => {
    c.fx.mark(Mark.Wave, 'wind', x, y, z, .8, r, .35);
    c.pop(x, y + .45, z, 1.6);
  });
};
const SNAKE: Row = [
  skyRain, rush(pound(1.15)), all(pound(1.45), zap(0.7)), pound(1.6), all(pound(1.5), roar(0.8, { cone: true })), all(pound(1.7), zap(0.8)), all(pound(1.9, { end: 1.5 }), roar(1), zap(0.9)),
];
/** Ultimates that go another way in the big battle than in a duel: there they are held on, or strike from the air. */
// Luffy's giant fists are his own arm: here only the air it tears and the blow are drawn.
const FIELD: Partial<Record<FighterId, (Cue | null)[]>> = {
  rayleigh_dark: [null, all(as('crimson', storm(1.05, { shell: Shell.Skirt })), as('crimson', roar(0.6)))],
  katakuri_mochi: [all(donuts(4, 1.2, { iron: true }), after(0.1, flurry(16, 1.25, 'fist', { matter: Matter.Flesh, tone: 'iron', end: 1.5 })))],
  boa_empress: [
    all(send('boot', 2.4, { boom: 1, matter: Matter.Flesh, tone: 'crimson' }), plough(0.9), after(0.2, scatter(Puff.Heart, 16, 1.4, { end: 0 }))),
    all(send('boot', 2.7, { from: 'sky', boom: 0.75, matter: Matter.Flesh, tone: 'crimson' }), after(0.2, scatter(Puff.Heart, 16, 1.4, { end: 0 })), as('crimson', roar(0.6))),
  ],
  smoker_white: [all(send('snake', 1.5, { n: 3, spread: 2.2, boom: 0.4 }), coil(5, 1.3), cloud(1.1)), all(storm(1.1), send('snake', 1.4, { n: 2, spread: 5, boom: 0.4 }))],
  doflamingo_string: [null, null, volley(strings(9, { fall: true, size: 1.5, end: 0.55 }), strings(16, { fall: true, size: 1.7, end: 1.1 }))],
  sanji: [null, all(kicks(8, 1.1), pillar(4, 0.9))],
  garp_fist: [all(send('fist', 2.6, { boom: 0.6, hoops: 4 }), plough(1.1), roar(0.7, { cone: true })), all(send('fist', 2.9, { boom: 0.6, hoops: 4 }), roar(1, { cone: true }))],
  luffy: [null, null, flurry(12, 1.35, null, { end: 1.7 })],
  luffy_post_ts: [null, null, null, all(punch(0.75, { boom: 1.75 }), as('gear4', roar(0.8))), volley(punch(0.75, { boom: 1.7, steam: false }), all(punch(0.95, { boom: 1.85, steam: false }), as('gear4', zap(0.9))))],
};
const COLUMN: Record<Slot, number> = { Q: 0, WQ: 1, SQ: 2, E: 3, WE: 4, SE: 5, R: 6 };

export function moveOf(id: FighterId, form: number, slot: Slot, snake = false): Cue | null {
  const rows = MOVES[id];
  if (!rows) return null;
  if (id === 'luffy_post_ts' && form === 3 && snake) return SNAKE[COLUMN[slot]];
  return rows[Math.min(rows.length - 1, Math.max(0, form))][COLUMN[slot]];
}

export interface BlowSpec extends Pick<CastSpec, 'id' | 'form' | 'snake' | 'tint' | 'floor'> {
  at: Spot;
  /** Where it drives whoever is hit. */
  yaw: number;
  power: 0 | 1 | 2 | 3;
  haki: boolean;
}
export interface StepSpec extends Pick<CastSpec, 'id' | 'form' | 'snake' | 'tint' | 'floor'> { at: Spot; yaw: number; gone: boolean }
/** One press of a Q/E chain, or one empowered click. */
export interface FollowSpec extends Omit<CastSpec, 'slot' | 'startup' | 'active' | 'tier' | 'size' | 'zone' | 'echo'> {
  band: FollowBand;
  /** 0 for the first press after the skill. */
  step: number;
  kind: FollowKind;
  /** Seconds from now to the first blow; then `blows` of them, `gap` seconds apart. */
  T: number;
  blows: number;
  gap: number;
  /** How far the strike reaches. */
  range: number;
  /** The hero itself travels to the place it is aimed at. */
  moves: boolean;
  /** From foe to foe. */
  hops?: readonly { x: number; z: number }[];
  /** An area that goes with the hero. */
  own?: boolean;
}
const { min, max, round, hypot, sin, cos, PI } = Math;
/** How far a drawn-back arm points to the side and up. One that would come between the hero and the camera is held closer. */
const LEAN = 0.75, NEAR = 0.3, RISE = 0.3;
/** Half the breadth of a hero: whoever is touched is struck. */
const BODY = 0.85;
/** Half the width that a cue of size 1 fills, for each kind of strike. */
const SPAN: Partial<Record<FollowKind, number>> = { dash: 1.35, return: 1.5, wave: 1.45, pierce: 0.95, reach: 1.4, hook: 1.1, boomerang: 1.4, slam: 2.7, burst: 2.6, field: 3, shadow: 2.4 };

/** Something thrown, with the hero's element streaming off it. The game says where it is. */
export class Ride {
  private x = NaN; private y = 0; private z = 0;
  private run = 0; private rings = 0;
  constructor(private readonly c: Cast, private readonly body: Rider | null, private readonly s: number) {}
  to(x: number, y: number, z: number, yaw: number): void {
    const { c, s } = this;
    this.body?.to(x, y, z, yaw);
    if (Number.isNaN(this.x)) { this.x = x; this.y = y; this.z = z; }
    const dx = x - this.x, dy = y - this.y, dz = z - this.z, d = hypot(dx, dy, dz);
    if (d < 0.01) return;
    for (this.run += d; this.run > 0.42; this.run -= 0.42) {
      const u = 1 - (this.run - 0.42) / d, px = this.x + dx * u, py = this.y + dy * u, pz = this.z + dz * u;
      c.shed(px + about(0.45) * s, py + about(0.45) * s, pz + about(0.45) * s, (-dx / d) * 2.5, 0.3, (-dz / d) * 2.5, s);
      if (this.rings++ % 6 === 2) { c.dx = sin(yaw); c.dz = cos(yaw); c.hoop(px, py, pz, 1.05 * s, 'wind', 0.26); }
    }
    this.x = x; this.y = y; this.z = z;
  }
  end(): void { this.body?.end(); }
}
const SHUT = guard({ back: false, size: 1.25 });

/** What grows while an ultimate is held back: arms drawn far behind the shoulder, a palm that rises behind the hero, or a ball over the head. */
type Held = { arms: 1 | 2; size: number; tone?: Tone; puffs?: boolean } | { stand: SpiritName; size: number } | { ball: number };
const HELD: Partial<Record<FighterId, (Held | null)[]>> = {
  luffy: [null, null, { arms: 1, size: 2.3, puffs: true }],
  luffy_post_ts: [null, null, { arms: 2, size: 1.7, tone: 'armour', puffs: true }],
  garp_fist: [{ arms: 1, size: 1.6 }],
  sengoku_buddha: [null, { stand: 'palm', size: 1.7 }],
  ace_flame: [null, null, { ball: 2 }],
};
/** Seconds that a held thing lasts at most. No ultimate can be held for longer. */
const HOLD = 4;

/** What stirs round a hero that waits: an ultimate held back, or blows still left after one. Called every frame. */
export class Simmer {
  private held?: { it: Held; led: (Rider | null)[]; side: number };
  private age = 0; private next = 0; private drops = 0; private ripe = false;
  constructor(private readonly moves: HeroMoves, /** An ultimate being drawn back, which grows and grows. */ private readonly charge = false) {}
  tick(h: Omit<StepSpec, 'gone'>, height: number, hand: Spot | null, power: number, dt: number): void {
    const { fx } = this.moves, k = min(2.2, max(0.9, height / 2.6)), q = this.charge ? 0.35 + 0.65 * power : 0.28;
    this.age += dt;
    if (this.charge) hand = this.hold(h, height, k, power) ?? hand;
    this.drops += dt * (this.charge ? 12 + 20 * power : 8) * (fx.low ? 0.45 : 1);
    const full = this.charge && power >= 1 && !this.ripe;
    if (this.drops < 1 && this.age < this.next && !full) return;
    const c = this.moves.point(h), { b } = c, y = max(c.y, c.floor(c.x, c.z));
    for (; this.drops >= 1; this.drops--) {
      const a = rnd() * TAU, r = (1.3 - 0.4 * power) * k;
      c.shed(c.x + sin(a) * r, y + 0.1 + rnd() * 0.6 * height * q, c.z + cos(a) * r, cos(a) * 3.4 * q, 1.6 + 3.4 * q, -sin(a) * 3.4 * q, (0.42 + 0.4 * q) * k);
    }
    if (this.age >= this.next) {
      this.next = this.age + (this.charge ? 0.2 - 0.1 * power : 0.4);
      const u = this.charge ? (this.age * 1.7) % 1 : 0.25 + 0.4 * rnd();
      fx.arc(b.stroke, rnd() < 0.3 ? b.spark : b.tone, c.x, y + (0.1 + 0.75 * u) * height, c.z, rnd() * TAU, (1.55 - 0.45 * u) * k, (1.15 - 0.4 * u) * k, 4.2, this.charge ? 0.3 : 0.42, { width: 0.12 + 0.18 * q, draw: 0.34, hold: 0.45, spin: 5 + 6 * q, roll: about(0.2), vy: 0.9 });
      if (this.charge && hand) c.gather(hand, (0.8 + 0.7 * power) * k, 0.3, 4);
      if (this.charge && b.volt) c.crawl(2, c.x, y + 0.45 * height, c.z, 1.4 * k, b.volt, 0.14 * k);
    }
    if (!full) return;
    // The moment worth waiting for.
    this.ripe = true;
    const p = hand ?? { x: c.x, y: y + 0.6 * height, z: c.z };
    fx.puff(Puff.Glint, 'light', p.x, p.y, p.z, 0, 0, 0, 0.36, 3.4 * k, 0.6 * k, { near: 1, spin: 5 });
    fx.arc(Stroke.Blade, 'light', p.x, p.y, p.z, rnd() * TAU, 1.7 * k, 0.4 * k, TAU * 0.95, 0.24, { width: 0.16, draw: 0.1, roll: about(0.5) });
    fx.mark(Mark.Wave, b.tone, c.x, y, c.z, 0.7 * k, 2.6 * k, 0.4);
    fx.mark(Mark.Rays, 'light', c.x, y, c.z, 0.9 * k, 2.5 * k, 0.34);
  }
  /** The body itself, larger and larger, and never between the hero and the camera. Gives the place where the strength gathers. */
  private hold(h: Omit<StepSpec, 'gone'>, height: number, k: number, power: number): Spot | null {
    const it = this.held?.it ?? HELD[h.id]?.[h.form];
    if (!it) return null;
    const { fx } = this.moves, b = brushOf(h.id, h.form, h.tint, h.snake), { x, y, z } = h.at, tone = b.skin ?? b.tone;
    if (!this.held) {
      const away = (a: number) => sin(a) * (x - fx.eye.x) + cos(a) * (z - fx.eye.z);
      this.held = {
        it, side: away(h.yaw + PI - LEAN) > away(h.yaw + PI + LEAN) ? -1 : 1,
        led: 'ball' in it ? [fx.orb(b.tone, x, y, z, 0.2, HOLD)] : 'stand' in it ? [fx.rider(it.stand, b.matter, tone, x, y - 9, z, h.yaw, 0.2, HOLD)]
          : Array.from({ length: it.arms }, () => fx.rider('fist', b.matter, it.tone ?? tone, x, y - 9, z, h.yaw, 0.2, HOLD)),
      };
    }
    const { led, side } = this.held, tremble = power < 1 ? 0 : 0.05 * k, at = { x, y, z };
    const put = (i: number, px: number, py: number, pz: number, size: number, yaw: number, pitch = 0) => {
      led[i]?.size(size);
      led[i]?.to(px + about(tremble), py + about(tremble), pz + about(tremble), yaw, pitch);
      if (!i) { at.x = px; at.y = py; at.z = pz; }
    };
    if ('ball' in it) {
      const r = it.ball * k * (0.3 + 0.7 * power) * (1 + 0.03 * sin(this.age * 17));
      put(0, x, y + height + 0.35 + r, z, r, h.yaw);
    } else if ('stand' in it) {
      const s = it.size * k * (0.4 + 0.6 * power), ex = x - fx.eye.x, ez = z - fx.eye.z, l = max(0.01, hypot(ex, ez)), d = 0.5 * k + 0.35 * s;
      // It pushes the way the hero looks, but never shows the camera its narrow side.
      const eye = Math.atan2(-ex, -ez), back = cos(eye - h.yaw) < 0 ? PI : 0, off = Math.atan2(sin(eye - h.yaw - back), cos(eye - h.yaw - back));
      put(0, x + (ex / l) * d, y + 0.55 * height + (0.4 + 0.6 * power) * s, z + (ez / l) * d, s, eye - back - max(-0.5, min(0.5, off)));
    } else for (let i = 0; i < led.length; i++) {
      // Breath by breath, as air is blown into the bone.
      const p = it.puffs ? min(4, Math.floor(power * 4) + min(1, ((power * 4) % 1) * 3)) / 4 : power, s = it.size * k * (0.34 + 0.66 * p);
      const a = h.yaw + PI + (i ? -side * NEAR : side * LEAN), d = 1.45 * s * cos(RISE) + 0.12 * k;
      put(i, x + sin(a) * d, y + 0.7 * height + 1.45 * s * sin(RISE), z + cos(a) * d, s, a, RISE);
    }
    return at;
  }
  /** The blow begins, or is given up. */
  end(): void {
    this.held?.led.forEach((it) => it?.end(0.12));
    this.held = undefined;
  }
}
/** What lies where an ultimate ended, until the next press calls it back. Without a body of its own the caller shows one. */
interface Left {
  body?: { name: SpiritName; matter: MatterKind; tone: Tone };
  /** Water that stands there as a wall, or a web on the floor. */
  wave?: true; web?: true;
  size: number;
  /** How high it hovers. */
  high?: number;
  /** Seconds between two stirs. */
  every: number;
  stir(c: Cast, o: { x: number; y: number; z: number; /** Toward the hero. */ yaw: number; hand: Spot; s: number; n: number }): void;
}
const LEFT: Partial<Record<FighterId, (Left | null)[]>> = {
  // The rocket fist hangs in the air on its own jet.
  franky_pre_ts: [null, { body: { name: 'fist', matter: Matter.Metal, tone: 'redmetal' }, size: 1.15, high: 1.35, every: 0.06, stir: ({ fx }, { x, y, z, yaw, s, n }) => {
    const bx = -sin(yaw), bz = -cos(yaw), px = x + bx * 1.85 * s, pz = z + bz * 1.85 * s;
    fx.puff(Puff.Flame, n % 3 ? 'fire' : 'laser', px, y, pz, bx * 6 + about(0.8), about(0.6), bz * 6 + about(0.8), 0.28, 0.85 * s, 0.25 * s, { stretch: 0.05 });
    if (n % 3 === 0) fx.puff(Puff.Cloud, 'whitesmoke', px + bx * 1.1 * s, y, pz + bz * 1.1 * s, bx * 3.4, 0.8, bz * 3.4, 0.6, 0.35 * s, 0.95 * s);
    if (n % 5 === 0) fx.arc(Stroke.Wind, 'wind', px, y, pz, yaw, 0.35 * s, 0.75 * s, 5.4, 0.22, { width: 0.2, draw: 0.2, pitch: PI / 2 });
  } }],
  // The hot string stays hooked where it struck and trembles back to the finger.
  doflamingo_string: [{ web: true, size: 2, every: 0.08, stir: ({ fx, b }, { x, y, z, hand, s, n }) => {
    for (let i = 0; i < (fx.low ? 1 : 3); i++) {
      const a = i * 2.1 + 0.4, r = 0.5 * s * (i ? 1 : 0);
      fx.line(i ? Line.Thread : Line.Rope, i ? b.tone : 'fire', hand.x, hand.y, hand.z, x + sin(a) * r, y + 0.12, z + cos(a) * r, i ? 0.05 : 0.1, 0.15, { bow: 0.5 + 0.2 * i, stray: 0.35, jumps: 1, reach: 0.02, hold: 0.6, tip: 0.8 });
    }
    if (n % 3 === 0) fx.puff(Puff.Streak, 'fire', x + about(0.4 * s), y + 0.15, z + about(0.4 * s), about(1.4), 2.4 + rnd() * 2, about(1.4), 0.4, 0.2, 0.05, { g: 5 });
  } }],
  // The hammer goes on crackling.
  loki_elbaf: [{ size: 1.5, every: 0.18, stir: (c, { x, y, z, s, n }) => {
    c.crawl(2, x, y + 0.7 * s, z, 1.25 * s, n % 3 ? 'violetvolt' : 'goldvolt', 0.13 * s);
    if (n % 4 === 0) c.fx.mark(Mark.Glow, 'violetvolt', x, y, z, 1.1 * s, 1.5 * s, 0.7, { power: 0.5 });
  } }],
  // The sea stands still, for once.
  whitebeard_quake: [null, { wave: true, size: 2.1, every: 0.13, stir: ({ fx }, { x, y, z, yaw, s, n }) => {
    const u = (n % 7) / 3 - 1, sx = cos(yaw), sz = -sin(yaw), px = x + sx * u * s, pz = z + sz * u * s;
    fx.puff(Puff.Drop, 'water', px, y + 1.15 * s, pz, sin(yaw) * 2.4 + about(0.8), 1.6 + rnd() * 1.6, cos(yaw) * 2.4 + about(0.8), 0.6, 0.26, 0.1, { g: 9, stretch: 0.05 });
    fx.puff(Puff.Cloud, 'steam', px + sin(yaw) * 0.5 * s, y + 0.15, pz + cos(yaw) * 0.5 * s, sin(yaw) * 1.4, 0.5, cos(yaw) * 1.4, 0.5, 0.25 * s, 0.5 * s);
    if (n % 4 === 0) fx.mark(Mark.Pool, 'water', x + sx * about(0.5 * s), y, z + sz * about(0.5 * s), 0.7 * s, 1.35 * s, 0.9, { power: 0.8 });
  } }],
};
export const leftOf = (id: FighterId, form: number): Left | null => LEFT[id]?.[form] ?? null;
/** One thing left behind, told every frame where it lies. */
export class Remains {
  private led?: Rider | null;
  private age = 0; private next = 0; private n = 0;
  constructor(private readonly moves: HeroMoves, private readonly it: Left) {}
  /** The kit draws the thing itself, not only what stirs round it. */
  get whole(): boolean { return !!(this.it.body || this.it.wave || this.it.web); }
  /** `at`: the floor under it. `stay`: seconds that it can lie there at most. */
  tick(h: Omit<StepSpec, 'gone'>, height: number, at: Spot, hand: Spot, stay: number, dt: number): void {
    const { it } = this, { fx } = this.moves, k = min(1.7, max(0.9, height / 2.6)), s = it.size * k, yaw = Math.atan2(h.at.x - at.x, h.at.z - at.z);
    if (this.led === undefined) {
      const { x, y, z } = at, life = stay;
      this.led = null;
      if (it.body) this.led = fx.rider(it.body.name, it.body.matter, it.body.tone, x, y, z, yaw, s, life);
      else if (it.wave) {
        fx.shell(Shell.Water, Form.Wave, 'water', x, y, z, s, s, 1.15 * s, 1.15 * s, life, { yaw, pitch: 0, hold: 0.94 });
        this.led = fx.reins('wall');
      } else if (it.web) {
        fx.mark(Mark.Web, brushOf(h.id, h.form, h.tint, h.snake).tone, x, y, z, 0.6 * s, s, life, { hold: 0.94 });
        this.led = fx.reins('mark');
      }
    }
    this.age += dt;
    const y = at.y + (it.high ?? 0) * k + (it.body ? 0.1 * k * sin(this.age * 4) : 0);
    if (it.body) this.led?.to(at.x, y, at.z, yaw);
    if (this.age < this.next) return;
    this.next = this.age + it.every * (fx.low ? 1.8 : 1);
    it.stir(this.moves.point(h), { x: at.x, y, z: at.z, yaw, hand, s, n: this.n++ });
  }
  end(): void { this.led?.end(0.14); }
}

/** Whether the kit itself draws what this hero holds back. */
export const holds = (id: FighterId, form: number): boolean => !!HELD[id]?.[form];
/** Light, heavy, skill and ultimate blows. A skill already ends in a burst of its own, so its blow is the smaller one. */
const BLOW = [0.85, 1.15, 1, 1.45];

/** The ultimate of a form over the ground it strikes. */
export function ultOf(id: FighterId, form: number, snake = false): Cue | null {
  return (!snake && FIELD[id]?.[form]) || moveOf(id, form, 'R', snake);
}

/** The ramp nearest to a colour of the older parts of the game. Rounded, so that there are never many. */
const toneOf = (hex: number): Tone => (hex & 255) > 200 && ((hex >> 8) & 255) > 200 && (hex >> 16) > 200 ? 'wind' : rampOf((((hex >> 4) & 0x0f0f0f) * 17));

/** Draws the heroes' moves: who casts what, and every move still going on. */
export class HeroMoves {
  readonly fx = new AnimeFx();
  private live: Cast[] = [];
  private run = 0;
  private readonly last = { t: -1, x: 0, z: 0 };

  get group() { return this.fx.group; }

  /** Use snapshots here: the fighter and impact vectors are scratch objects shared by successive hits. */
  combo(h: Omit<StepSpec, 'gone'>, to: Spot, hand: Spot, route: MouseRoute, final: boolean, side: number, size: number): void {
    const {family,left,right}=route;
    const column=(left-1+2*(right-1)+(family===3||family===5?1:0))%3;
    const q=family===4||family===5;
    const e=family===1||family===3;
    const slot:Slot=q||(!e&&(left+right+h.form+(family??0))%2===0)
      ? (['Q','WQ','SQ'] as const)[column] : (['E','WE','SE'] as const)[column];
    const origin = { x: h.at.x, y: h.at.y, z: h.at.z };
    const contact = { x: hand.x, y: hand.y, z: hand.z };
    const c = new Cast(this.fx, {
      ...h, at: origin, slot, to: { x: to.x, y: origin.y, z: to.z }, hand: () => contact,
      height: Math.min(3.6, Math.max(2, (to.y - origin.y) * 1.85)), facing: h.yaw,
      startup: .044, active: .16, tier: 1, size: size * (final ? .76 : .56),
    });
    c.hurry = .4;
    comboCue(c, route, final, final ? moveOf(h.id, h.form, slot, h.snake) : null, side);
    this.live.push(c);
  }

  /** False: this hero has no drawn move here, and the caller shows its own. */
  cast(spec: CastSpec, cue: Cue | null = moveOf(spec.id, spec.form, spec.slot, spec.snake)): boolean {
    if (!cue) return false;
    const { startup, hurry, airborne } = cue===kaminari ? {startup:spec.startup,hurry:1,airborne:false} : onTime(cue, spec), c = new Cast(this.fx, { ...spec, startup });
    if (spec.contact) spec.contact.pending = airborne;
    c.hurry = hurry;
    c.fence(true);
    cue(c);
    c.fence(false);
    // In the big battle it strikes everybody in a wide fan: the ground there answers too.
    if (spec.wide && spec.range && !c.flooded && (spec.slot === 'Q' || spec.slot === 'E')) c.at(c.T, () => c.fan());
    this.live.push(c);
    return true;
  }
  /** An ultimate, from the first breath to the last blow. False: there is no drawing for it. */
  ult(spec: UltSpec, cue: Cue | null = spec.stage ? stepOf(spec.id, spec.form, spec.stage, spec.snake) : ultOf(spec.id, spec.form, spec.snake)): boolean {
    if (!cue) return false;
    this.live.push(...ultimate(this.fx, spec, cue));
    return true;
  }
  /** Three heroes strike as one. */
  union(show: UnionShow): void { this.live.push(...union(this.fx, show, ultOf)); }
  /** One press of a chain: what the hero does, and every blow that comes of it. */
  follow(s: FollowSpec): void {
    const { band, step, kind, blows, gap, range, moves, hops, own, ...rest } = s, T = max(0.04, s.T), { go, beat } = chainOf(s.id, band, step, kind), hold = (blows - 1) * gap;
    const size = kind === 'cleave' ? min(1.35, max(0.9, range / 5.4)) : min(1.45, max(0.8, (s.radius ?? 2.6) / (SPAN[kind] ?? 2.6))), o = s.from ?? s.at;
    const spec: CastSpec = { ...rest, range, slot: band, tier: 2, size: kind === 'nova' || kind === 'spin' || kind === 'guard' ? min(1.8, max(1, (s.radius ?? 2.6) / 2.6)) : size, startup: T, active: hold };
    // Nothing of it is seen where it does not strike.
    const wide = (s.radius ?? 1.4) + BODY;
    if (kind === 'nova' || kind === 'spin') spec.within = { fan: wide + 0.6, lane: 0, wide };
    else if (kind === 'cleave') spec.within = { fan: range + BODY + 0.6, lane: 0, wide };
    else if (kind === 'wave' || kind === 'pierce' || kind === 'reach' || kind === 'hook') spec.within = { fan: max(3, wide), lane: range + BODY + 0.6, wide: max(2, wide) };
    if (go) this.due(go, spec, T, hold, moves ? { x: s.to.x - o.x, z: s.to.z - o.z } : undefined);
    if (!beat) return;
    // Every blow begins so much earlier that it lands together with its harm.
    const clock = new Cast(this.fx, spec), lead = hops ? T : min(0.2, max(0.05, gap * 0.45));
    for (let i = 0; i < (hops?.length ?? blows); i++) clock.at(max(0, hops ? T * i : T + i * gap - lead), () => {
      const h = s.at, to = hops ? { ...hops[i], y: 0 } : own ? { x: h.x, y: h.y, z: h.z } : s.to;
      this.due(beat, { ...spec, to, echo: i > 0 || !hops, active: 0, from: hops ? hops[i - 1] ?? o : own ? undefined : s.from }, lead, 0);
    });
    this.live.push(clock);
  }
  /** Begins a move so that its greatest blow falls `T` seconds from now. `way`: how far the hero travels until then. */
  private due(cue: Cue, spec: CastSpec, T: number, hold: number, way?: { x: number; z: number }): void {
    // Rounded: the same press at another distance need not be rehearsed again.
    const W = max(0.04, round(T * 40) / 40), o = spec.from ?? spec.at, y = spec.at.y;
    const t = timing(cue, spec, W, 0, way && ((u) => ({ x: o.x + way.x * min(1, u), y, z: o.z + way.z * min(1, u) })));
    const c = new Cast(this.fx, { ...spec, startup: t.startup, active: hold });
    if (spec.contact && t.airborne) spec.contact.pending = true;
    c.hurry = t.hurry;
    c.fence(true);
    cue(c);
    c.fence(false);
    this.live.push(c);
  }
  /** Something the hero has thrown and the game steers. */
  ride(s: Omit<StepSpec, 'gone'>, band: FollowBand, step: number, kind: FollowKind): Ride {
    const f = chainOf(s.id, band, step, kind).flown ?? {}, c = this.point(s), { b } = c, { x, y, z } = s.at, size = f.size ?? 1;
    return new Ride(c, f.body ? this.fx.rider(f.body, f.matter ?? b.matter, f.tone ?? b.skin ?? b.tone, x, y, z, s.yaw, size, 2.4, { flap: f.flap, spin: f.spin, eyes: b.eyes }) : null, 0.9 * max(0.8, size));
  }
  /** A blow has met the stance of this hero. */
  parry(s: Omit<StepSpec, 'gone'>): void { parry(this.point(s)); }
  /** One blow landing. In a flurry only every third gets more than the burst, so both fighters stay visible through it. */
  hit(h: BlowSpec): void {
    const { x, y, z } = h.at, { last } = this, t = this.fx.time;
    this.run = t - last.t < 0.14 && Math.hypot(x - last.x, z - last.z) < 2 ? this.run + 1 : 0;
    last.t = t; last.x = x; last.z = z;
    const c = this.point(h);
    if (this.run % 3) c.pop(x, y, z, 0.7 * BLOW[h.power]);
    else c.blow(x, y, z, BLOW[h.power], h.power > 0, h.haki);
  }
  /** An arm of hardened Haki kicks off the air and turns a corner there; `way` is where it came from. */
  corner(h: Omit<StepSpec, 'gone'>, way: Spot, size = 1): void { turned(this.point(h), way, size); }
  /** A fist of the Snakeman's barrage comes down there. */
  struck(h: Omit<StepSpec, 'gone'>, way: Spot, size = 1): void { struck(this.point(h), way, size); }
  /** The hero pushes off, lands, or is gone. */
  step(h: StepSpec): void { stepOff(this.point(h), h.gone); }
  /** Somebody has been stunned, slowed, tied down… */
  /** What an R leaves on the ground for a while: a bubbling pool as wide as it hurts. */
  pool(at: Spot, radius: number, sec: number, tone: Tone, floor: CastSpec['floor']): void {
    const c = this.point({ id: 'magellan_venom', form: 1, at, yaw: 0, floor }), { fx } = c, g = c.floor(at.x, at.z), TAU = Math.PI * 2;
    fx.mark(Mark.Pool, tone, at.x, g, at.z, radius * 0.4, radius, sec, { hold: 0.85, spin: 0.12 });
    fx.mark(Mark.Pool, tone, at.x, g, at.z, radius * 0.2, radius * 0.62, sec, { hold: 0.85, spin: -0.2, delay: 0.1 });
    fx.mark(Mark.Wave, tone, at.x, g, at.z, radius * 0.96, radius, sec, { hold: 0.9 });
    for (let i = fx.n(26); i-- > 0;) {
      const a = Math.random() * TAU, r = radius * Math.sqrt(Math.random()) * 0.92;
      fx.puff(i % 5 ? Puff.Bubble : Puff.Skull, tone, at.x + Math.sin(a) * r, g + 0.15, at.z + Math.cos(a) * r, 0, 1.1 + Math.random(), 0, 0.9, 0.18, 0.55, { delay: Math.random() * Math.max(0.1, sec - 1) });
    }
  }
  bond(at: Spot, kind: Bond, floor: CastSpec['floor']): void { bind(this.point({ id: 'luffy', form: 0, at, yaw: 0, floor }), kind); }
  /** The hero takes up its stance behind a wall of its own element. */
  shield(h: Omit<StepSpec, 'gone'>, height: number): void {
    const c = this.point(h, height);
    SHUT(c);
    this.live.push(c);
  }
  /** The passive of a hero wakes. */
  sign(h: Omit<StepSpec, 'gone'>, height: number): void {
    const q = signOf(h.id);
    if (!q) return;
    const c = this.point(h, height);
    q(c);
    this.live.push(c);
  }
  /** Further blows are ready: a ring closes round the hero. */
  armed(h: Omit<StepSpec, 'gone'>): void {
    const c = this.point(h), { fx, b } = c, y = max(c.y, c.floor(c.x, c.z));
    fx.mark(Mark.Wave, b.tone, c.x, y, c.z, 2.3, 0.9, 0.34);
    for (let i = 0; i < 2; i++) fx.arc(b.stroke, i ? b.spark : b.tone, c.x, y + 0.6 + 0.9 * i, c.z, rnd() * TAU, 1.7, 0.85, 4.4, 0.3, { width: 0.24, draw: 0.3, spin: 8, roll: about(0.25) });
  }
  /** The plain ring of a shock wave, for everything in the game that is not a hero's move. */
  wave(x: number, y: number, z: number, r0: number, r1: number, hex: number, life: number, power: number): void {
    this.fx.mark(Mark.Wave, toneOf(hex), x, y, z, r0, r1, life, { power });
  }
  /** The air bursts where something fast turns or sets off along `yaw`. */
  airPop({ x, y, z }: Spot, yaw: number, hex: number, s: number): void {
    const c = this.point({ id: 'luffy', form: 0, at: { x, y, z }, yaw, floor: null }), tone = toneOf(hex);
    c.hoop(x, y, z, 1.35 * s, 'wind', 0.24);
    c.hoop(x, y, z, 0.95 * s, tone, 0.26, { kind: Stroke.Ink, width: 0.26 });
    c.sparks(4, x, y, z, 9 * s, { tone, up: 0.8, life: 0.2, s: 0.8, g: 0 });
  }
  /** The drawing kit at one place, without a move. */
  point(h: Omit<StepSpec, 'gone'>, height = 2.9): Cast {
    const { x, y, z } = h.at;
    return new Cast(this.fx, { id: h.id, form: h.form, snake: h.snake, tint: h.tint, floor: h.floor, slot: 'Q', at: h.at, to: { x: x + 3 * Math.sin(h.yaw), y, z: z + 3 * Math.cos(h.yaw) }, height, startup: 0, active: 0, tier: 1 });
  }
  update(dt: number, eye: Spot, low: boolean): void {
    const fx = this.fx;
    fx.low = low;
    fx.eye.set(eye.x, eye.y, eye.z);
    for (let i = this.live.length; i-- > 0;) if (!this.live[i].step(dt)) this.live.splice(i, 1);
    fx.update(dt);
  }
  reset(): void { this.live.length = 0; this.fx.reset(); }
  dispose(): void { this.live.length = 0; this.fx.dispose(); }
}
