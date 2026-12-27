import type { FighterId } from '../../../../shared/economyCatalog';
import type { MouseRoute } from '../../../../shared/mouseCombos';
import type { Cast } from './cast';
import { Stroke } from './arcs';
import { Puff } from './puffs';
import { Mark } from './ground';
import { Form, Shell } from './shells';
import {
  all, as, bite, coil, cross, donuts, hands, hole, iai, jabs, kicks, pillar, quake,
  rain, roar, room, rubble, scatter, send, shots, slam, slash, spears, spikes,
  strike, strings, twister, vines, wave, zap, type Cue,
} from './moves';
import { strokes } from './santoryu';
import { Stuff } from './solids';

// Two short moves per fighter. These share the materials, spirits and strokes of their
// native skills, without summoning another full area cast on every click.
type Pair = readonly [Cue, Cue];
const strikes: Record<FighterId, Pair> = {
  luffy: [send('fist', 1.1), send('fist', 1.35, { n: 2, gap: .035 })],
  luffy_post_ts: [send('fist', 1.26, { hoops: 2 }), slam(1.1, { body: 'fist' })],
  zoro_pre_ts: [strokes(2, .56), all(strokes(3, .66), send('tiger', 1.5))],
  zoro: [all(strokes(2, .6), wave(1, { size: 1.2, trio: true })), all(send('dragon', 1.7), strokes(4, .72))],
  sanji_pre_ts: [kicks(2), send('boot', 1.42, { from: 'floor' })],
  sanji: [send('boot', 1.3), all(kicks(3), pillar(1, .85, { shell: Shell.Flame }))],
  nami_pre_ts: [zap(.86), strike(1, 1.1)],
  nami_storm: [strike(1), all(zap(1), strike(2, 1.12))],
  usopp_sogeking: [shots(3), as('fire', shots(1, { size: 2.3 }))],
  usopp_snipe: [shots(2, { kind: Puff.Leaf }), vines(5, 1.15)],
  chopper_pre_ts: [send('hoof', 1.2), scatter(Puff.Petal, 8, 1.5)],
  chopper_monster: [jabs(3, 1, { kind: 'claw' }), slam(1.32, { body: 'hoof' })],
  robin_pre_ts: [send('palm', 1.15), hands(3, 1.1)],
  robin_bloom: [hands(4, .82), all(hands(2, 1.35, { giant: true }), scatter(Puff.Petal, 9))],
  franky_pre_ts: [shots(4), send('fist', 1.6)],
  franky_cyborg: [spears(3, [Stuff.Metal, 'redmetal'], 1.22), send('fist', 1.6, { n: 2 })],
  brook_pre_ts: [jabs(3), all(iai(.94), scatter(Puff.Note, 6))],
  brook_soul: [all(iai(.9), scatter(Puff.Note, 5)), all(spikes(5, 1), cross(1.1))],
  jinbe_tide: [send('fist', 1.24), send('shark', 1.55, { bow: 1 })],
  boa_empress: [spears(3, [Stuff.Candy, 'love'], 1.15), all(send('boot', 1.45), scatter(Puff.Heart, 7))],
  law_surgeon: [slash(2), all(room(.82, { cuts: 3 }), iai(.86))],
  smoker_white: [send('snake', 1), twister(.94)],
  ace_flame: [shots(3, { size: 1.14 }), send('fist', 1.65, { boom: 1.18 })],
  enel_god: [zap(1), all(strike(2), pillar(1, .93, { shell: Shell.Volt }))],
  magellan_venom: [coil(2, .92), send('snake', 1.25, { n: 3, spread: 1.2, gap: .03 })],
  marco_phoenix: [all(kicks(2), scatter(Puff.Feather, 6)), send('bird', 1.62, { flap: 7 })],
  doflamingo_string: [strings(3), strings(6, { fall: true })],
  kizaru_light: [kicks(2, 1.1), rain(5, 'light', 1.1)],
  akainu_magma: [send('fist', 1.52), send('hound', 1.54, { from: 'under' })],
  aokiji_frost: [spears(3, [Stuff.Ice, 'ice'], 1.25), all(send('bird', 1.25), spikes(4))],
  katakuri_mochi: [donuts(1), donuts(2, 1.2, { iron: true })],
  fujitora_gravity: [wave(1), all(rain(3, 'rock', 1.2), rubble(.9, 4))],
  kaido: [slam(.96), all(slam(1.25), zap(.88))],
  bigmom_soul: [as('sun', wave(1)), as('goldvolt', strike(2, 1.25))],
  lucci_cp0: [jabs(3, 1, { kind: 'claw' }), cross(1.2, { kind: Stroke.Claw })],
  loki_elbaf: [slam(.92), all(strike(1), spikes(4))],
  sengoku_buddha: [send('palm', 1.25), all(send('palm', 1.8), roar(.76))],
  shanks_crimson: [iai(1), all(wave(1, { size: 1.35 }), roar(.8))],
  garp_fist: [send('fist', 1.35), all(slam(1.22, { body: 'fist' }), rubble(.8, 5))],
  whitebeard_quake: [slash(1), quake(.9, { n: 3 })],
  blackbeard_dark: [hole(.7), as('quake', quake(.94))],
  rayleigh_dark: [wave(1, { size: 1.1 }), all(iai(1.12), cross(.94))],
  roger_king: [slash(2, { flat: true }), all(wave(1, { size: 1.52 }), strike(1, .88))],
};
const dragons: Pair = [bite(1.18), all(send('dragon', 1.42), zap(1))];
const blackDragon: Pair = [as('blackflame', dragons[0]), as('blackflame', dragons[1])];
const mamba: Pair = [send('fist', 1, { n: 3, from: 'sky', gap: .034 }), send('snake', 1.35, { bow: 1.2 })];

export function comboCue(c: Cast, route: MouseRoute, final: boolean, skill: Cue | null, side: number) {
  const { id, form, snake } = c.s;
  const special = id === 'loki_elbaf' && form === 3 ? blackDragon
    : id === 'kaido' && form % 2 === 1 ? dragons
    : id === 'luffy_post_ts' && form === 3 && snake ? mamba : null;
  const pair = special ?? strikes[id];
  const { family, left, right } = route;
  const heavy = family === 2 || family === 3 || family === 5;
  const lead = (left + form + (heavy ? 1 : 0)) % 2;
  if (!final) {
    pair[lead](c);
    return;
  }
  // Only one native cue per finish. Keep long channels out of rapid chains.
  if (special) {
    const index = (left + right + (family ?? -1) + form) % 3;
    if (index < 2) special[index](c);
    else if (special === mamba) send('snake', 1, { n: 2, spread: .7, gap: .04 })(c);
    else (special === blackDragon ? as('blackflame', roar(1)) : roar(1))(c);
  } else (skill ?? pair[1 - lead])(c);

  c.at(c.T, () => {
    const { tx:x, ty:g, tz:z, yaw, b, fx }=c;
    const y=g+1.23, r=1.58+.105*right;
    const tilt=[.1,.62,-.5,1.02,-.91,.34,-1.3][(family??-1)+1]+.22*form;
    const arc=(angle:number, roll:number, sweep:number, delay=0, size=1, rise=0)=>{
      c.blade(x,y+rise,z,yaw+angle,.32*r,size*r,sweep,.31,
        {kind:b.stroke,roll:roll+tilt,width:.29,delay,spin:side*1.7});
    };
    // The opener leaves a readable silhouette even when early beats are culled.
    switch(left){
      case 1:
        fx.shell(b.wall,Form.Column,b.tone,x,y,z,.22,.68*r,.55,1.7*r,.26,
          {yaw,pitch:0,twist:5*side,top:.08,power:.86});
        break;
      case 2:
        arc(-.5,.85,3.9); arc(.5,-.85,-3.9,.035);
        break;
      case 3:
        for(let i=-1;i<=1;i++)arc(i*.84,i*.47,side*3,.035*(i+1),1.18,i*.46);
        break;
      case 4:
        for(let i=0;i<4;i++)arc(i*1.571,1.24,2.72,.024*i,.93,.42);
        break;
      case 5:
        for(let i=0;i<5;i++){
          const a=tilt+1.257*i;
          c.bolt(x+Math.sin(a)*r*1.34,y+.72+(i%2)*r,z+Math.cos(a)*r*1.34,x,y,z,.115,b.volt??b.tone,
            {life:.23,delay:.024*i});
        }
        break;
      case 6:
        for(const sign of [-1,1])fx.shell(b.wall,Form.Funnel,b.tone,x,g,z,.32,.76*r,.6,2.45*r,.42,
          {twist:sign*5,top:1.46,yaw:tilt+sign,delay:sign>0?.052:0,power:.77});
        break;
    }
    const delay=.065;
    switch(right){
      case 1:
        c.hoop(x,y,z,.81*r,b.tone,.29,{kind:b.stroke,width:.19,v:4});
        break;
      case 2:
        c.blade(x,y,z,yaw,.5*r,1.5*r,side*6,.36,{spin:side*6,roll:.16,width:.4,delay});
        break;
      case 3:
        fx.shell(b.wall,Form.Funnel,b.tone,x,g,z,.24,r,.32,2.12*r,.4,{twist:4*side,top:1.45,delay});
        break;
      case 4:
        for(let i=0;i<3;i++)arc(i*2.09,i*.83,(i===1?-1:1)*3.7,delay+i*.062,.67+i*.22,i*.5-.55);
        break;
      case 5:
        fx.shell(b.wall,Form.Crown,b.tone,x,g,z,.4,1.36*r,.2,r,.33,{top:1.3,delay});
        fx.mark(b.mark,b.tone,x,g,z,.32,r*1.64,.49);
        break;
      case 6:
        fx.mark(Mark.Rift,b.tone,x,g,z,.45,r*1.62,.51);
        arc(0,1.57-tilt,side*4.6,delay,1.55,.85);
        c.bolt(x,y+3*r,z,x,g,z,.31,b.volt??b.tone,{life:.33,delay});
        break;
    }
  });
}
