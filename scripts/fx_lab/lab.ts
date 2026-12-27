import { breathShape, breathSlot } from '../../shared/dragonBreath';
import * as THREE from 'three';
import * as arcs from '../../src/game/vfx/anime/arcs';
import * as bolts from '../../src/game/vfx/anime/bolts';
import * as floods from '../../src/game/vfx/anime/floods';
import * as ground from '../../src/game/vfx/anime/ground';
import * as puffs from '../../src/game/vfx/anime/puffs';
import * as shells from '../../src/game/vfx/anime/shells';
import * as solids from '../../src/game/vfx/anime/solids';
import * as spirits from '../../src/game/vfx/anime/spirits';
import { AnimeFx } from '../../src/game/vfx/anime/AnimeFx';
import * as brushes from '../../src/game/vfx/anime/brushes';
import { Cast, type CastSpec } from '../../src/game/vfx/anime/cast';
import * as moves from '../../src/game/vfx/anime/moves';
import { HeroMoves, moveOf, ultOf } from '../../src/game/vfx/anime/heroMoves';
import { stepOf } from '../../src/game/vfx/anime/heroSteps';
import { ultimate } from '../../src/game/vfx/anime/ultimates';
import { channelDuration, ultimateSpec, ultimateTravel } from '../../shared/ultimateTargeting';
import { strikeOf, ultimatePlan } from '../../shared/ultimateSteps';
import { chainMoves, chainSteps, followUpFor, type FollowBand } from '../../shared/followUps';
import { strikeTime } from '../../src/game/ChainStrikes';
import type { FighterId } from '../../shared/economyCatalog';
import { mobaAttackReach } from '../../src/game/mobaAim';
import { getCharactersData } from '../../src/game/specsLoader';

/** A floor half stone, half grass, two dummies 6.5 m apart, and a film strip of whatever a scene draws between them. */
let W = 460, H = 300;
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1.5);
renderer.setSize(W, H);
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x24465c);
scene.add(new THREE.HemisphereLight(0xffffff, 0x556070, 2.4));
const sun = new THREE.DirectionalLight(0xfff2dc, 2.2);
sun.position.set(-6, 12, 5);
scene.add(sun);

const paint = document.createElement('canvas');
paint.width = paint.height = 1024;
const g = paint.getContext('2d')!;
g.fillStyle = '#3f8f35';
g.fillRect(0, 0, 1024, 1024);
for (let i = 0; i < 9000; i++) {
  g.fillStyle = ['#4aa63c', '#357c2f', '#5bb848', '#2f6d2b'][i & 3];
  g.fillRect((i * 379) % 1024, (i * 211 + ((i * i) % 97)) % 1024, 4, 7);
}
g.fillStyle = '#2f4a78';
g.fillRect(0, 300, 1024, 330);
for (let y = 0; y < 6; y++) for (let x = 0; x < 17; x++) {
  g.fillStyle = ['#46669e', '#3d5b90', '#5072a8', '#42609a'][(x * 7 + y * 3) & 3];
  g.fillRect(x * 64 - (y & 1) * 32 + 2, 300 + y * 55 + 2, 60, 51);
}
const floorMap = new THREE.CanvasTexture(paint);
floorMap.colorSpace = THREE.SRGBColorSpace;
floorMap.anisotropy = 8;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshLambertMaterial({ map: floorMap }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const dummy = (x: number, color: number) => {
  const one = new THREE.Group(), skin = new THREE.MeshLambertMaterial({ color: 0xf0bd8c }), cloth = new THREE.MeshLambertMaterial({ color });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, px: number, py: number, pz: number) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz);
    one.add(m);
  };
  add(new THREE.CapsuleGeometry(0.36, 0.7, 4, 12), cloth, 0, 1.45, 0);
  add(new THREE.SphereGeometry(0.3, 16, 12), skin, 0, 2.35, 0);
  for (const s of [-1, 1]) {
    add(new THREE.CapsuleGeometry(0.15, 0.7, 4, 8), cloth, 0, 0.55, s * 0.2);
    add(new THREE.CapsuleGeometry(0.11, 0.7, 4, 8), skin, 0, 1.45, s * 0.48);
  }
  one.position.x = x;
  scene.add(one);
  return one;
};
const hero = dummy(-3.25, 0xc92f2f), foe = dummy(3.25, 0x31333c);

const camera = new THREE.PerspectiveCamera(36, W / H, 0.1, 200);
const views: Record<string, () => void> = {
  moba: () => { camera.position.set(0, 25 * Math.sin(0.838) + 1, 25 * Math.cos(0.838)); camera.lookAt(0, 0.8, 0); },
  close: () => { camera.position.set(0, 15 * Math.sin(0.838) + 1, 15 * Math.cos(0.838)); camera.lookAt(0, 1, 0); },
  ult: () => { camera.position.set(0, 27 * Math.sin(0.838), 27 * Math.cos(0.838)); camera.lookAt(0, 0, 0); },
  duel: () => { camera.position.set(0, 3, 15); camera.lookAt(0, 1.9, 0); },
  /** As in the big battle: 25 m away, looking down at 48°, with its wide lens. */
  field: () => { camera.position.set(0, 25 * Math.sin(0.838) + 1, 25 * Math.cos(0.838)); camera.lookAt(0, 1, 0); },
  /** Straight from above, to measure what is covered. */
  above: () => { camera.position.set(0, 60, 0.01); camera.lookAt(0, 0, 0); },
};
const LENS: Record<string, number> = { field: 48, above: 30 };
for (const [name, go] of Object.entries(views)) views[name] = () => { camera.fov = LENS[name] ?? 36; camera.updateProjectionMatrix(); go(); };
const fx = new AnimeFx();
scene.add(fx.group);

type Cue = (fx: AnimeFx, at: { ax: number; bx: number; y: number; z: number; yaw: number; dx: number; dz: number }) => void;
/** Moves that still have something to do. */
let live: Cast[] = [];
const spec = (o: Partial<CastSpec> = {}): CastSpec => ({ id: 'ace_flame', form: 0, slot: 'Q', at: { x: -3.25, y: 0, z: 0 }, height: 2.9, to: { x: 3.25, y: 0, z: 0 }, startup: 0.14, active: 0.28, tier: 1, ...o });
const begin = (o: Partial<CastSpec> = {}): Cast => {
  const c = new Cast(fx, spec(o));
  live.push(c);
  return c;
};
/** One blow of a material at the second dummy. */
const boomOf = (name: brushes.BrushName, s = 1.1, x = 3.25): void => {
  const c = begin();
  c.with(brushes.Kinds[name], () => c.boom(x, 1.4, 0, s));
};
/** A way to move, drawn with the material of a hero. */
const act = (name: brushes.BrushName, cue: moves.Cue, o: Partial<CastSpec> = {}): void => {
  const c = begin(o);
  c.b = brushes.Kinds[name];
  cue(c);
};
const kit = { THREE, fx, begin, boomOf, act, ...moves, ...brushes, ...arcs, ...bolts, ...floods, ...ground, ...puffs, ...shells, ...solids, ...spirits };
const at = { ax: -3.25, bx: 3.25, y: 0, z: 0, yaw: Math.PI / 2, dx: 1, dz: 0 };

/** Plays cues one after another; each row of the picture is one cue, each column one moment. */
function film(cues: [string, Cue][], times: number[], view = 'moba'): string {
  views[view]();
  camera.updateMatrixWorld();
  const out = document.createElement('canvas');
  out.width = times.length * W;
  out.height = cues.length * H;
  const c = out.getContext('2d')!;
  c.font = '18px sans-serif';
  cues.forEach(([name, cue], row) => {
    fx.reset();
    fx.update(0);
    fx.eye.copy(camera.position);
    live = [];
    cue(fx, at);
    let now = 0;
    times.forEach((t, col) => {
      while (now < t - 1e-6) {
        const d = Math.min(1 / 60, t - now);
        now += d;
        live = live.filter((c) => c.step(d));
        fx.update(d);
      }
      fx.update(0);
      renderer.render(scene, camera);
      c.drawImage(renderer.domElement, col * W, row * H, W, H);
    });
    c.fillStyle = '#ff0';
    c.fillText(name, 6, row * H + 20);
  });
  return out.toDataURL('image/jpeg', 0.88);
}
/** One picture per move: every row is a form of a hero, the columns are Q, W+Q, S+Q, E, W+E, S+E and R. `rows`: "id:form" or "id:3:snake". */
/** `war`: as large as in the big battle, on somebody so many metres away; only these slots. */
function table(rows: string[], when = [0.3, 0.3, 0.3, 0.34, 0.34, 0.34, 0.5], view = 'close', war = 0, only?: string[]): string {
  views[view]();
  const KEYS: Record<string, string> = { Q: 'U_neutral', WQ: 'W_U', SQ: 'S_U', E: 'I_neutral', WE: 'W_I', SE: 'S_I', R: 'O_ult' };
  camera.updateMatrixWorld();
  const out = document.createElement('canvas'), slots = (only ?? ['Q', 'WQ', 'SQ', 'E', 'WE', 'SE', 'R']) as ('Q' | 'WQ' | 'SQ' | 'E' | 'WE' | 'SE' | 'R')[];
  if (war) { hero.position.set(-war / 2, 0, 0); foe.position.set(war / 2, 0, 0); }
  out.width = slots.length * W;
  out.height = rows.length * H;
  const c = out.getContext('2d')!;
  c.font = '15px sans-serif';
  rows.forEach((name, row) => {
    const [id, form, snake] = name.split(':');
    slots.forEach((slot, col) => {
      fx.reset();
      fx.update(0);
      fx.eye.copy(camera.position);
      live = [];
      const ult = slot === 'R', o: Partial<CastSpec> = { id: id as FighterId, form: +form, snake: !!snake, slot, tier: ult ? 4 : 1, active: ult ? 0.6 : 0.28, radius: ult ? 4.2 : undefined };
      if (war) {
        const skill = getCharactersData().characters.find((q) => q.id === id)?.forms[+form]?.skills?.[KEYS[slot] as 'U_neutral'] as { range?: number; aoeRadius?: number } | undefined, range = mobaAttackReach(skill?.range ?? skill?.aoeRadius ?? 9), jaw = (id === 'kaido' && (+form === 1 || +form === 3)) || (id === 'loki_elbaf' && +form === 3);
        Object.assign(o, { at: { x: -war / 2, y: 0, z: 0 }, to: { x: Math.min(war / 2, range - war / 2), y: 0, z: 0 }, height: jaw ? 5 : 3.2, wide: true, range, active: jaw ? 0.9 : 0.28, mouth: jaw ? () => ({ x: 1.4 - war / 2, y: 3.6, z: 0 }) : undefined });
      }
      const band = breathSlot(id, +form, KEYS[slot]);
      if (band) {
        const breath = breathShape(band, !!war);
        Object.assign(o, { breath, range: breath.length, active: breath.seconds });
      }
      const cast = begin(o);
      moveOf(o.id!, +form, slot, !!snake)?.(cast);
      if (war && !cast.flooded && (slot === 'Q' || slot === 'E')) cast.at(cast.T, () => cast.fan());
      for (let now = 0; now < when[col] - 1e-6; now += 1 / 60) {
        live = live.filter((q) => q.step(1 / 60));
        fx.update(1 / 60);
      }
      renderer.render(scene, camera);
      c.drawImage(renderer.domElement, col * W, row * H, W, H);
    });
    c.fillStyle = '#ff0';
    c.fillText(name, 5, row * H + 16);
  });
  if (war) { hero.position.set(-3.25, 0, 0); foe.position.set(3.25, 0, 0); }
  return out.toDataURL('image/jpeg', 0.86);
}
/** What a hero does by itself in a match: the presses of the chains go through here. */
const game = new HeroMoves();
scene.add(game.group);
/** Presses of the Q/E chains and charged clicks, "id:form:Q" ("R" for the clicks after an ultimate): each row is one of them, its steps side by side, each with `after` seconds from its blow. */
function chains(rows: string[], after = [-0.04, 0.06, 0.2, 0.42], most = 2, view = 'close'): string {
  views[view]();
  camera.updateMatrixWorld();
  const out = document.createElement('canvas');
  out.width = most * after.length * W;
  out.height = rows.length * H;
  const c = out.getContext('2d')!;
  c.font = '15px sans-serif';
  rows.forEach((name, row) => {
    const [id, form, band] = name.split(':'), first = followUpFor(id, band as FollowBand);
    if (!first) return;
    chainSteps(first).slice(0, most).forEach((s, step) => {
      const own = s.own || !s.range || s.kind === 'nova' || s.kind === 'spin' || s.kind === 'guard', d = own ? 0 : s.kind === 'cleave' ? s.range : Math.min(6.5, s.range), from = { x: own ? 0 : -d / 2, z: 0 }, to = { x: own ? 0 : d / 2, y: 0, z: 0 }, moves = chainMoves(s.kind);
      const T = strikeTime(s.kind, d), hops = s.kind === 'ricochet' ? [{ x: 0.5, z: -2 }, { x: 3.2, z: 0.6 }, { x: 0, z: 2.6 }] : undefined, gap = s.every ?? 0.17, blows = hops ? 1 : s.hits, at = { x: from.x, y: 0, z: 0 };
      hero.position.set(from.x, 0, 0);
      foe.position.set(own ? 2.4 : s.kind === 'cleave' ? from.x + 3.4 : to.x, 0, 0);
      game.reset();
      game.update(0, camera.position, false);
      if (s.kind !== 'hook' && s.kind !== 'boomerang') game.follow({ id: id as FighterId, form: +form, band: band as FollowBand, step, kind: s.kind, T, blows, gap, range: s.range, radius: s.radius || undefined, own: s.own, moves, hops, at, from, to, facing: Math.PI / 2, height: 2.9,
        way: s.kind === 'echo' ? [{ x: -3.2, z: 1.5 }, { x: -1, z: -1.4 }, { x: 1.2, z: 1.2 }, { x: 3.2, z: -0.4 }] : undefined });
      else game.follow({ id: id as FighterId, form: +form, band: band as FollowBand, step, kind: s.kind, T, blows: 1, gap, range: s.range, radius: s.radius, moves, at, from, to, facing: Math.PI / 2, height: 2.9 });
      let now = 0, ride: ReturnType<HeroMoves['ride']> | undefined, last = T + (hops ? 2 * T : (blows - 1) * gap);
      after.forEach((t, col) => {
        // The middle pictures of something that strikes several times show its middle blows.
        const when = t < 0 ? T + t : col === after.length - 1 ? last + t : T + ((last - T) * (col - 1)) / Math.max(1, after.length - 2) + t;
        while (now < when - 1e-6) {
          const step = Math.min(1 / 60, when - now);
          now += step;
          if (moves && !hops) { at.x = from.x + (to.x - from.x) * Math.min(1, now / T); hero.position.x = at.x; }
          if ((s.kind === 'hook' || s.kind === 'boomerang') && now > T) {
            const u = (now - T) / 0.24, x = from.x + (u < 1 ? u : Math.max(0, 2 - u)) * (s.range - 1);
            ride ??= game.ride({ id: id as FighterId, form: +form, at: { x: from.x, y: 1.3, z: 0 }, yaw: Math.PI / 2 }, band as FollowBand, step, s.kind);
            if (u < 2) ride.to(x, 1.3, 0, u < 1 || s.kind === 'hook' ? Math.PI / 2 : -Math.PI / 2); else ride.end();
          }
          game.update(step, camera.position, false);
        }
        renderer.render(scene, camera);
        const X = (step * after.length + col) * W, Y = row * H;
        c.drawImage(renderer.domElement, X, Y, W, H);
        c.fillStyle = '#ff0';
        if (!col) c.fillText(`${name} ${step + 1} ${s.kind}: ${s.en}`, X + 5, Y + 16);
      });
    });
  });
  game.reset();
  game.update(0, camera.position, false);
  return out.toDataURL('image/jpeg', 0.86);
}

/** The signs of the passives: `after` seconds each, `cols` heroes in a row. */
function signs(ids: string[], after = [0.12, 0.34], cols = 4, view = 'close'): string {
  views[view]();
  camera.updateMatrixWorld();
  const out = document.createElement('canvas');
  out.width = cols * after.length * W;
  out.height = Math.ceil(ids.length / cols) * H;
  const c = out.getContext('2d')!;
  c.font = '15px sans-serif';
  c.fillStyle = '#ff0';
  hero.position.set(0, 0, 0);
  foe.position.set(3.2, 0, 0);
  ids.forEach((name, n) => {
    const [id, form = 0] = name.split(':');
    game.reset();
    game.update(0, camera.position, false);
    game.sign({ id: id as FighterId, form: +form, at: { x: 0, y: 0, z: 0 }, yaw: Math.PI / 2 }, 2.9);
    let now = 0;
    after.forEach((t, k) => {
      while (now < t - 1e-6) { const step = Math.min(1 / 60, t - now); now += step; game.update(step, camera.position, false); }
      renderer.render(scene, camera);
      const X = ((n % cols) * after.length + k) * W, Y = Math.floor(n / cols) * H;
      c.drawImage(renderer.domElement, X, Y, W, H);
      if (!k) c.fillText(id, X + 5, Y + 16);
    });
  });
  game.reset();
  game.update(0, camera.position, false);
  return out.toDataURL('image/jpeg', 0.86);
}

const edge = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x9fe8ff }));
scene.add(edge);
/** Ultimates over the ground they really strike (outlined). One row per form, "id:form" or "id:3:snake"; the pictures: half of the wind-up, just before the blow, and `after` seconds from it. */
/** `fine`: moments round the blow of ONE ultimate instead, five in a row. A name ending in "@2" is its next press, "@3" the one after. */
function ults(rows: string[], after = [0.05, 0.2, 0.45], gap = 9, view = 'ult', fine?: number[]): string {
  views[view]();
  camera.updateMatrixWorld();
  const out = document.createElement('canvas'), cols = fine ? 5 : after.length + 2;
  out.width = cols * W;
  out.height = (fine ? Math.ceil(fine.length / cols) : rows.length) * H;
  const c = out.getContext('2d')!;
  c.font = '15px sans-serif';
  rows.forEach((name, row) => {
    const [who, press] = name.split('@'), [id, form, snake] = who.split(':'), first = ultimateSpec(id as FighterId, +form, !!snake), stage = +(press ?? 0), plan = stage ? ultimatePlan(id as FighterId, +form, !!snake) : null, kind = plan?.kind;
    const z = plan ? strikeOf(plan, stage, first) : first, back = kind === 'recall' && !plan!.self, under = z.self || plan?.zone?.own || kind === 'decoy', beam = z.theme === 'beam' && (z.shape === 'line' || z.shape === 'cone');
    if (!z) return;
    const reach = Math.min(z.range || gap, gap), left = { x: under ? 0 : -reach / 2, z: 0 }, right = { x: under ? 0 : reach / 2, z: 0 }, from = back ? right : kind === 'throw' ? { x: left.x + 2, z: 0 } : left, to = back ? left : right;
    const cast = { origin: from, target: to, spec: z }, at = { ...(kind === 'throw' ? left : from), y: 0 }, hold = channelDuration(z), W0 = z.windup, also = kind === 'mark' ? [{ x: to.x - 2, z: -5.5 }, { x: to.x - 1, z: 5 }] : undefined;
    foe.position.set(back ? 0 : to.x + (z.shape === 'ring' ? 0.7 * z.radius : under ? 2.4 : 0), 0, 0);
    const pts: THREE.Vector3[] = [], half = z.shape === 'cone' ? (z.radius * reach) / z.range : z.radius;
    if (z.shape === 'line' || z.shape === 'cone') pts.push(new THREE.Vector3(from.x, 0.05, z.shape === 'line' ? -half : 0), new THREE.Vector3(to.x + 1.6, 0.05, -half), new THREE.Vector3(to.x + 1.6, 0.05, half), new THREE.Vector3(from.x, 0.05, z.shape === 'line' ? half : 0));
    else for (let i = 0; i < 48; i++) pts.push(new THREE.Vector3(to.x + Math.sin(i * 0.1309) * half, 0.05, Math.cos(i * 0.1309) * half));
    edge.geometry.dispose();
    edge.geometry = new THREE.BufferGeometry().setFromPoints(pts);
    fx.reset();
    fx.update(0);
    fx.eye.copy(camera.position);
    const cue = stage ? stepOf(id as FighterId, +form, stage, !!snake) : ultOf(id as FighterId, +form, !!snake);
    if (!cue) return;
    live = ultimate(fx, { id: id as FighterId, form: +form, snake: !!snake, stage, also, at, from, to: { ...to, y: 0 }, height: 2.9, zone: { shape: z.shape, motion: z.motion, radius: z.radius, range: z.range, windup: W0, beats: z.channel?.pulses ?? 1, gap: z.channel?.interval ?? 0, stream: beam && !!z.channel }, path: z.motion === 'cast' ? undefined : (part) => ultimateTravel(cast, part) }, cue);
    let now = 0;
    (fine?.map((t) => W0 + t) ?? [0.55 * W0, W0 - 0.03, W0 + after[0], ...after.slice(1).map((t) => W0 + t + (hold ? (hold * (after.indexOf(t) === after.length - 1 ? 1 : 0.5)) : 0))]).forEach((t, col) => {
      while (now < t - 1e-6) {
        const d = Math.min(1 / 60, t - now);
        now += d;
        if (z.motion !== 'cast') Object.assign(at, ultimateTravel(cast, now / W0));
        if (back) hero.position.set(to.x, 0, 0);
        else hero.position.set(at.x, at.y, at.z);
        live = live.filter((q) => q.step(d));
        fx.update(d);
      }
      renderer.render(scene, camera);
      c.drawImage(renderer.domElement, (col % cols) * W, (row + Math.floor(col / cols)) * H, W, H);
      if (fine) { c.fillStyle = '#ff0'; c.fillText(fine[col].toFixed(2), (col % cols) * W + 5, Math.floor(col / cols) * H + H - 8); }
    });
    c.fillStyle = '#ff0';
    c.fillText(`${name} ${kind ? kind + ' ' + plan!.en + ' ' : ''}${z.shape} ${z.motion}${z.channel ? ' x' + z.channel.pulses : ''}`, 5, row * H + 16);
  });
  hero.position.set(-3.25, 0, 0);
  foe.position.set(3.25, 0, 0);
  edge.geometry.dispose();
  edge.geometry = new THREE.BufferGeometry();
  return out.toDataURL('image/jpeg', 0.86);
}
/** A model from the side and the front, with the joint of its jaw (blue) and the mouth found for it (red). `rows`: "file:bone". Gives also the mouth in the bone's own space. */
async function jaws(rows: string[], lift = 0): Promise<string> {
  const [{ GLTFLoader }, { DRACOLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/loaders/DRACOLoader.js'), import('meshoptimizer/decoder')]);
  const loader = new GLTFLoader();
  loader.setDRACOLoader(new DRACOLoader().setDecoderPath('/draco/'));
  loader.setMeshoptDecoder(MeshoptDecoder);
  const out = document.createElement('canvas'), c = out.getContext('2d')!;
  out.width = 2 * W;
  out.height = rows.length * H;
  hero.visible = foe.visible = floor.visible = false;
  for (const [n, row] of rows.entries()) {
    const [file, bone] = row.split(':'), g = await loader.loadAsync(`/models/heroes/${file}`), box = new THREE.Box3();
    scene.add(g.scene);
    g.scene.updateMatrixWorld(true);
    const node = g.scene.getObjectByName(bone)!, joint = node.getWorldPosition(new THREE.Vector3()), dots: THREE.Mesh[] = [], front: THREE.Vector3[] = [], p = new THREE.Vector3();
    g.scene.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      const at = m.skeleton.bones.indexOf(node as THREE.Bone), { position, skinIndex, skinWeight } = m.geometry.attributes;
      m.skeleton.update();
      for (let i = 0; i < position.count; i++) {
        let held = 0;
        for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === at) held += skinWeight.getComponent(i, k);
        if (held > 0.5) { p.fromBufferAttribute(position as THREE.BufferAttribute, i); m.applyBoneTransform(i, p); front.push(p.clone().applyMatrix4(m.matrixWorld)); }
      }
    });
    box.setFromObject(g.scene);
    front.sort((a, b) => b.z - a.z);
    const some = front.slice(0, Math.max(1, Math.round(front.length * 0.05))), tip = some.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(Math.max(1, some.length)), size = box.getSize(new THREE.Vector3());
    tip.x = joint.x;
    tip.y += lift * size.y;
    const own = node.worldToLocal(tip.clone()), mid = joint.clone().lerp(tip, 0.5), r = 0.22 * size.length();
    for (const [q, color] of [[joint, 0x2060ff], [tip, 0xff2020]] as const) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(r * 0.03), new THREE.MeshBasicMaterial({ color, depthTest: false }));
      dot.position.copy(q);
      dot.renderOrder = 99;
      scene.add(dot);
      dots.push(dot);
    }
    for (const [k, way] of [[0, new THREE.Vector3(1, 0.05, 0.1)], [1, new THREE.Vector3(0.3, 0.2, 1)]] as const) {
      camera.fov = 36;
      camera.updateProjectionMatrix();
      camera.position.copy(mid).addScaledVector(way.normalize(), r * 2.4);
      camera.lookAt(mid);
      renderer.render(scene, camera);
      c.drawImage(renderer.domElement, k * W, n * H, W, H);
    }
    c.fillStyle = '#ff0';
    c.font = '13px sans-serif';
    c.fillText(`${file} ${bone}: ${own.toArray().map((v) => v.toFixed(4)).join(', ')}  (${front.length} corners)`, 5, n * H + 15);
    scene.remove(g.scene, ...dots);
  }
  hero.visible = foe.visible = floor.visible = true;
  return out.toDataURL('image/jpeg', 0.86);
}
await fx.ready;
const size = (w: number, h: number) => {
  W = w;
  H = h;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
};
Object.assign(window, { lab: { size, kit, film, table, ults, chains, signs, jaws, fx, renderer, scene, camera } });
