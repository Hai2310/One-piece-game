import * as THREE from 'three';

/**
 * Colour ramps. A drawn effect only knows how hot, thick or lit a spot is (0…1); which colour that is stands here, one row
 * for each material. From the dark rim over the body to the glowing heart, like the few flat tones of a drawn film.
 * The last two numbers say how much the rim and the heart hide what is behind them: 1 paint, 0 pure light.
 */
export type Ramp = readonly [rim: number, shade: number, body: number, hot: number, heart: number, coverRim: number, coverHeart: number];

export const RAMPS = {
  fire: [0x6a0d06, 0xc9260a, 0xff6a0f, 0xffbe2e, 0xfff4bd, 0.95, 0.7],
  sun: [0x8f1f02, 0xf04c04, 0xff9620, 0xffdd55, 0xfffbd6, 0.95, 0.7],
  magma: [0x1b0806, 0x7d1406, 0xf53c08, 0xffa024, 0xffeeaa, 1, 0.8],
  blast: [0x1d1513, 0x5a2414, 0xe2500f, 0xffb52c, 0xfff7d0, 1, 0.8],
  firefly: [0x1d3a04, 0x5d9a0a, 0xb4f02c, 0xeaff8c, 0xffffe0, 0.8, 0.5],
  phoenix: [0x05306e, 0x0a6fd0, 0x18bdf6, 0x7cf2ff, 0xfff3a2, 0.9, 0.65],
  ifrit: [0x0c1f7a, 0x1f55ea, 0x3cb0ff, 0xbdeeff, 0xffffff, 0.9, 0.65],
  ice: [0x1c62ac, 0x49a8e6, 0x9ce3ff, 0xe3fbff, 0xffffff, 1, 0.95],
  frost: [0x4a8fc4, 0x93cdee, 0xd0f0ff, 0xf6fdff, 0xffffff, 0.8, 0.8],
  water: [0x07357a, 0x0f70d0, 0x2fb4f6, 0xaeeaff, 0xffffff, 0.95, 0.9],
  light: [0xa86300, 0xffa800, 0xffd62a, 0xfff18a, 0xffffff, 0.75, 0.5],
  volt: [0x0c2f8f, 0x1f6fff, 0x5ccaff, 0xd4f6ff, 0xffffff, 0.7, 0.55],
  goldvolt: [0x7a4300, 0xf0a400, 0xffdf3a, 0xfffab4, 0xffffff, 0.7, 0.55],
  violetvolt: [0x35106e, 0x8b45f2, 0xc987ff, 0xf3dfff, 0xffffff, 0.75, 0.55],
  blackvolt: [0x7a2bff, 0x4a14b8, 0x1d0a52, 0x0a0320, 0x030008, 0.9, 1],
  haki: [0xff2444, 0xb30a26, 0x4a0212, 0x120006, 0x040002, 0.85, 1],
  storm: [0x161b30, 0x2c3554, 0x55628c, 0x9aa9cf, 0xe6eeff, 1, 1],
  gravity: [0x1a0838, 0x501daa, 0x9c50ff, 0xd8b2ff, 0xffffff, 0.92, 0.65],
  /** Black flames with light only along their tongues. */
  abyss: [0xb06cff, 0x5a1fc0, 0x1c0a38, 0x090312, 0x020005, 0.9, 1],
  dark: [0x9a5cff, 0x4a1a94, 0x1a0836, 0x07020f, 0x020005, 0.8, 1],
  venom: [0x1f0638, 0x60189e, 0xa840ea, 0xe59dff, 0xfbffd2, 1, 0.85],
  toxin: [0x2e0212, 0x930c28, 0xe5264c, 0xff8f9c, 0xfff2e2, 1, 0.85],
  /** The king's own Haki: deep red, never pink. */
  king: [0x140003, 0x7a0010, 0xe00a1e, 0xff5148, 0xffe3da, 1, 0.8],
  /** Shanks's hawk: black at the roots of its feathers, their edges white-hot red. */
  hawk: [0x0a0103, 0x5a030d, 0xe20d1e, 0xff4d40, 0xffeee2, 1, 0.85],
  crimson: [0x1a0008, 0x86001a, 0xff1f40, 0xff8d9e, 0xfff3f5, 0.95, 0.7],
  emerald: [0x04331f, 0x0b8f56, 0x2dff94, 0xb9ffd9, 0xffffff, 0.9, 0.65],
  hell: [0x0a0a14, 0x3b1a78, 0x25d987, 0xb6ffd4, 0xffffff, 1, 0.7],
  asura: [0x16063a, 0x5a22c4, 0xa65fff, 0xe3cdff, 0xffffff, 0.92, 0.65],
  steel: [0x3c5a78, 0x86aac6, 0xcbe6f7, 0xffffff, 0xffffff, 0.75, 0.6],
  saber: [0x6b3a00, 0xd48a12, 0xffcf62, 0xfff0b8, 0xffffff, 0.9, 0.65],
  soul: [0x123a86, 0x3f8fe0, 0x93dcff, 0xe6fbff, 0xffffff, 0.75, 0.6],
  wind: [0x5f7f92, 0xa6c4d2, 0xe2f2f8, 0xffffff, 0xffffff, 0.55, 0.45],
  love: [0x68083e, 0xcb1f7e, 0xff5eb2, 0xffbadf, 0xffffff, 0.92, 0.75],
  sakura: [0xa63d70, 0xe97eab, 0xffb6d3, 0xffe4ef, 0xffffff, 0.95, 0.9],
  orchid: [0x3d1466, 0x8a3fc4, 0xd68cff, 0xf5ddff, 0xffffff, 0.92, 0.75],
  thread: [0x9c2b66, 0xff86c2, 0xffd4ea, 0xffffff, 0xffffff, 0.8, 0.8],
  mochi: [0x6d5560, 0xcdb2bd, 0xf4e6eb, 0xffffff, 0xffffff, 1, 1],
  nika: [0x6f56c0, 0xb9a8f0, 0xf1ecff, 0xffffff, 0xffffff, 1, 1],
  steam: [0x81788a, 0xc0b5c5, 0xeae3eb, 0xffffff, 0xffffff, 0.9, 0.9],
  pinksteam: [0xb0516e, 0xe996ab, 0xffd3dc, 0xffffff, 0xffffff, 0.85, 0.85],
  whitesmoke: [0x4f5d6c, 0x8b9aaa, 0xc7d2dc, 0xf1f5f9, 0xffffff, 1, 1],
  soot: [0x100c0e, 0x292125, 0x4b4044, 0x7d7174, 0xaba0a1, 0.95, 0.9],
  dust: [0x57442f, 0x957c5f, 0xcbb28c, 0xeee0c2, 0xfff9ea, 0.92, 0.9],
  gold: [0x6a3c00, 0xcf8a04, 0xffca2c, 0xfff09c, 0xffffff, 0.92, 0.7],
  galaxy: [0x0a0c44, 0x2c34be, 0x7284ff, 0xd2daff, 0xffffff, 0.95, 0.65],
  quake: [0x17497a, 0x4aa3d8, 0xa2dbf6, 0xeefaff, 0xffffff, 0.75, 0.8],
  laser: [0x004a72, 0x00a6e6, 0x4ff1ff, 0xd8ffff, 0xffffff, 0.8, 0.6],
  leaf: [0x15450c, 0x3f9f1e, 0x8ceb3e, 0xdfffa0, 0xffffff, 0.95, 0.8],
  stone: [0x2b272d, 0x5a5460, 0x8f8996, 0xc7c2cd, 0xf4f1f7, 1, 1],
  earth: [0x2a1c12, 0x5f4630, 0x977652, 0xcdb08a, 0xf3e6cf, 1, 1],
  rubber: [0x7a1210, 0xd6342a, 0xff6a4d, 0xffc7a4, 0xfff6e4, 0.92, 0.75],
  pop: [0x3a0c14, 0xe8342c, 0xffb21e, 0xfff07a, 0xffffff, 1, 0.9],
  room: [0x064a72, 0x149fd6, 0x55dcff, 0xc9f7ff, 0xffffff, 0.7, 0.6],
  gamma: [0x064a34, 0x12a878, 0x5effc2, 0xd6fff0, 0xffffff, 0.8, 0.6],
  skin: [0x5c2a16, 0xc67d4c, 0xf2ba8a, 0xffe2c4, 0xffffff, 1, 1],
  /** Skin with the blood racing under it, and arms black with Haki that shine red. */
  flush: [0x6a1a20, 0xd4606a, 0xffa094, 0xffd9cc, 0xffffff, 1, 1],
  royalWake: [0x1b0309, 0x7b0321, 0xd70915, 0xff572b, 0xffd08d, .48, .24],
  royalArmour: [0xe80822, 0x06040b, 0x1b050e, 0xa2071a, 0xff6556, 1, 1],
  armour: [0x050207, 0x140812, 0x2a1222, 0x8e2c4a, 0xffd3db, 1, 1],
  /** The Snakeman's: the same black, but the light on it is alive. */
  mamba: [0x0b0208, 0x2c0617, 0x8a1234, 0xff3f66, 0xffe6ec, 1, 1],
  cobra: [0x0b0208, 0x1f040e, 0x5c0c25, 0xb8234a, 0xffc4d2, 1, 1],
  iron: [0x07060c, 0x1b1726, 0x39324f, 0x8f83b8, 0xffffff, 1, 1],
  redmetal: [0x240707, 0x861a16, 0xcf382b, 0xff9c82, 0xffffff, 1, 1],
  fur: [0x2c1508, 0x7a4622, 0xb97a42, 0xe8bd85, 0xfff4dc, 1, 1],
  scales: [0x0c1030, 0x243a86, 0x4a74cf, 0xa9c8ff, 0xffffff, 1, 0.9],
  night: [0x0b0612, 0x241238, 0x4a2a78, 0x9a6fe0, 0xf6e2ff, 1, 0.9],
  bone: [0x4a4436, 0xa79f88, 0xe7e1cf, 0xffffff, 0xffffff, 1, 1],
} satisfies Record<string, Ramp>;
export type RampName = keyof typeof RAMPS;

const ROWS = 256;
const WIDTH = 64;
export const RAMP_ROWS = ROWS;

const data = new Uint8Array(ROWS * WIDTH * 4);
let texture: THREE.DataTexture | undefined;
let used = 0;
const known = new Map<string, number>();

function write(row: number, r: Ramp): void {
  for (let x = 0; x < WIDTH; x++) {
    const at = (x / (WIDTH - 1)) * 4, i = Math.min(3, Math.floor(at)), f = at - i;
    const a = r[i] as number, b = r[i + 1] as number, o = (row * WIDTH + x) * 4;
    for (let c = 0; c < 3; c++) {
      const s = 16 - c * 8, p = (a >> s) & 255, q = (b >> s) & 255;
      data[o + c] = Math.round(p + (q - p) * f);
    }
    data[o + 3] = Math.round(255 * (r[5] + (r[6] - r[5]) * (x / (WIDTH - 1))));
  }
}

const made = new Map<number, Ramp>();
/** The ramp of a single colour, for outfits that bring their own. */
export function rampOf(hex: number): Ramp {
  let r = made.get(hex);
  if (!r) {
    const mix = (to: number, k: number) => [16, 8, 0].reduce((sum, s) => { const p = (hex >> s) & 255, q = (to >> s) & 255; return sum | (Math.round(p + (q - p) * k) << s); }, 0);
    r = [mix(0x000000, 0.72), mix(0x000000, 0.32), hex, mix(0xffffff, 0.6), 0xffffff, 0.9, 0.7];
    made.set(hex, r);
  }
  return r;
}

/** Row of a ready ramp, or of one made up by the caller (kept for next time). */
export function rampRow(r: RampName | Ramp): number {
  const key = typeof r === 'string' ? r : r.join();
  let row = known.get(key);
  if (row !== undefined) return row;
  row = used < ROWS ? used++ : ROWS - 1;
  known.set(key, row);
  write(row, typeof r === 'string' ? RAMPS[r] : r);
  if (texture) texture.needsUpdate = true;
  return row;
}

export function rampTexture(): THREE.DataTexture {
  if (texture) return texture;
  for (const name of Object.keys(RAMPS) as RampName[]) rampRow(name);
  texture = new THREE.DataTexture(data, WIDTH, ROWS, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.name = 'fx ramps';
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
