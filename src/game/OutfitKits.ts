import * as THREE from 'three';
import type { OutfitKitId } from '../../shared/economyCatalog';
import { createAnimeMToonMaterial, type JumpForceMaterial } from './AnimeCharacterEngine';

export interface OutfitKitBuildResult {
  head?: THREE.Group;
  torso?: THREE.Group;
  back?: THREE.Group;
  pelvis?: THREE.Group;
  handLeft?: THREE.Group;
  handRight?: THREE.Group;
  hideHeadwear?: boolean;
  disposables: THREE.Object3D[];
}

function makeKitMat(
  hex: number,
  emissiveHex = 0x000000,
  emissiveIntensity = 0
): JumpForceMaterial {
  const shade = new THREE.Color(hex).multiplyScalar(0.58).getHex();
  const mat = createAnimeMToonMaterial({
    color: hex,
    shadeColor: shade,
    rimColor: 0xffffff,
    rimPower: 3.2,
    rimLift: 0.25,
    emissive: emissiveHex,
    emissiveIntensity,
  });
  return mat;
}

let cachedFloralTex: THREE.CanvasTexture | null = null;
let cachedKimonoWaveTex: THREE.CanvasTexture | null = null;

function getHawaiianFloralTexture(): THREE.CanvasTexture {
  if (cachedFloralTex) return cachedFloralTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 0, 128, 128);
  const petals = ['#fde047', '#fb7185', '#ffffff', '#f97316'];
  for (let i = 0; i < 14; i++) {
    const cx = (i * 37 + 19) % 120;
    const cy = (i * 53 + 23) % 120;
    ctx.fillStyle = petals[i % petals.length];
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedFloralTex = tex;
  return tex;
}

function getKimonoWaveTexture(): THREE.CanvasTexture {
  if (cachedKimonoWaveTex) return cachedKimonoWaveTex;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#991b1b';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2.5;
  for (let y = 16; y <= 128; y += 28) {
    for (let x = 0; x <= 128; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 14, Math.PI, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 8, Math.PI, 0);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedKimonoWaveTex = tex;
  return tex;
}

export function buildOutfitKit(
  kit: OutfitKitId,
  dims: { headRadius: number; torsoH: number; shoulderW: number; bodyScale: number },
  mats: { primaryHex: number; secondaryHex: number; accentHex: number }
): OutfitKitBuildResult {
  const { headRadius: r, torsoH, shoulderW } = dims;
  const disposables: THREE.Object3D[] = [];
  const res: OutfitKitBuildResult = { disposables };

  const pMat = makeKitMat(mats.primaryHex);
  const sMat = makeKitMat(mats.secondaryHex);
  const aMat = makeKitMat(mats.accentHex, mats.accentHex, 0.25);

  const track = <T extends THREE.Object3D>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  switch (kit) {
    case 'wano_kimono': {
      // Piece 1: Wano patterned haori lapels + flowing sleeves
      const t = track(new THREE.Group());
      const kimonoMat = createAnimeMToonMaterial({
        map: getKimonoWaveTexture(),
        color: 0xffffff,
        shadeColor: 0x7f1d1d,
      });
      for (const side of [-1, 1]) {
        const lapel = new THREE.Mesh(
          new THREE.BoxGeometry(shoulderW * 0.42, torsoH * 0.92, 0.14),
          kimonoMat
        );
        lapel.position.set(side * shoulderW * 0.32, torsoH * 0.48, 0.19);
        lapel.rotation.z = side * -0.14;
        t.add(lapel);

        const pauldron = new THREE.Mesh(
          new THREE.BoxGeometry(shoulderW * 0.34, 0.18, 0.32),
          sMat
        );
        pauldron.position.set(side * shoulderW * 0.62, torsoH * 0.88, 0);
        pauldron.rotation.z = side * -0.35;
        t.add(pauldron);
      }
      // Piece 2: Thick braided gold Shimenawa waist rope + back bow knot
      const obi = new THREE.Mesh(
        new THREE.TorusGeometry(shoulderW * 0.62, 0.095, 10, 22),
        aMat
      );
      obi.rotation.x = Math.PI / 2;
      obi.position.set(0, torsoH * 0.18, 0);
      t.add(obi);
      res.torso = t;

      // Piece 3: Back shimenawa bow tails
      const b = track(new THREE.Group());
      for (const side of [-1, 1]) {
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.62, 8), aMat);
        tail.position.set(side * 0.16, torsoH * 0.15, -0.32);
        tail.rotation.z = side * 0.42;
        tail.rotation.x = 0.25;
        b.add(tail);
      }
      res.back = b;
      break;
    }

    case 'egghead_future': {
      // Piece 1: Holographic glowing cyber visor across eyes
      const h = track(new THREE.Group());
      const visorMat = makeKitMat(0x22d3ee, 0x06b6d4, 0.85);
      visorMat.transparent = true;
      visorMat.opacity = 0.84;
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(r * 1.07, r * 1.07, r * 0.36, 18, 1, true, -0.75, 1.5),
        visorMat
      );
      visor.position.set(0, -r * 0.05, 0.03);
      h.add(visor);
      const earNodeL = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.24, r * 0.24, 0.08, 12), aMat);
      earNodeL.rotation.z = Math.PI / 2;
      earNodeL.position.set(-r * 1.04, -r * 0.05, 0);
      const earNodeR = earNodeL.clone();
      earNodeR.position.x = r * 1.04;
      h.add(earNodeL, earNodeR);
      res.head = h;

      // Piece 2: Egghead DOM chest reactor + high tech collar
      const t = track(new THREE.Group());
      const collar = new THREE.Mesh(new THREE.TorusGeometry(r * 1.05, 0.075, 8, 20), sMat);
      collar.rotation.x = Math.PI / 2 + 0.18;
      collar.position.set(0, torsoH * 0.96, 0.02);
      const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), visorMat);
      chestCore.position.set(0, torsoH * 0.65, 0.3);
      t.add(collar, chestCore);
      res.torso = t;

      // Piece 3: Back twin jet thrusters + photon fins
      const b = track(new THREE.Group());
      for (const side of [-1, 1]) {
        const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.44, 10), pMat);
        pod.position.set(side * shoulderW * 0.42, torsoH * 0.58, -0.3);
        pod.rotation.x = 0.28;
        const glow = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.28, 8), visorMat);
        glow.position.set(side * shoulderW * 0.42, torsoH * 0.33, -0.37);
        glow.rotation.x = Math.PI + 0.28;
        b.add(pod, glow);
      }
      res.back = b;
      break;
    }

    case 'summer_beach': {
      // Piece 1: Sunglasses over eyes
      const h = track(new THREE.Group());
      const glassMat = makeKitMat(0x0f172a, 0x38bdf8, 0.18);
      const frameMat = makeKitMat(0xf43f5e);
      for (const side of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(r * 0.56, r * 0.32, 0.06), glassMat);
        lens.position.set(side * r * 0.36, -r * 0.04, r * 0.96);
        const rim = new THREE.Mesh(new THREE.BoxGeometry(r * 0.62, r * 0.38, 0.04), frameMat);
        rim.position.set(side * r * 0.36, -r * 0.04, r * 0.94);
        h.add(rim, lens);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(r * 0.3, 0.04, 0.04), frameMat);
      bridge.position.set(0, 0, r * 0.96);
      h.add(bridge);
      res.head = h;

      // Piece 2: Tropical floral open Hawaiian shirt + Flower Lei garland!
      const t = track(new THREE.Group());
      const floralMat = createAnimeMToonMaterial({
        map: getHawaiianFloralTexture(),
        color: 0xffffff,
        shadeColor: 0x0284c7,
      });
      for (const side of [-1, 1]) {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(shoulderW * 0.4, torsoH * 0.78, 0.12),
          floralMat
        );
        panel.position.set(side * shoulderW * 0.35, torsoH * 0.48, 0.2);
        t.add(panel);
      }
      const leiColors = [0xf43f5e, 0xfacc15, 0xffffff, 0x34d399];
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2;
        const blossom = new THREE.Mesh(
          new THREE.SphereGeometry(0.065, 8, 8),
          makeKitMat(leiColors[i % leiColors.length])
        );
        blossom.position.set(
          Math.cos(ang) * shoulderW * 0.42,
          torsoH * 0.88 + Math.sin(ang) * 0.04,
          Math.sin(ang) * 0.24 + 0.06
        );
        t.add(blossom);
      }
      res.torso = t;

      // Piece 3: Bright beach swim ring worn on the back!
      const b = track(new THREE.Group());
      const swimRingMat = makeKitMat(0xfb7185);
      const stripeMat = makeKitMat(0xfef08a);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(shoulderW * 0.65, 0.12, 12, 22), swimRingMat);
      ring.position.set(0, torsoH * 0.52, -0.34);
      const patch = new THREE.Mesh(new THREE.TorusGeometry(shoulderW * 0.65, 0.125, 10, 8, Math.PI * 0.4), stripeMat);
      patch.position.copy(ring.position);
      b.add(ring, patch);
      res.back = b;
      break;
    }

    case 'film_red_coat': {
      // Piece 1: Stage headset mic
      const h = track(new THREE.Group());
      const micBand = new THREE.Mesh(new THREE.TorusGeometry(r * 1.03, 0.03, 8, 16, Math.PI), aMat);
      micBand.rotation.z = Math.PI / 2;
      const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), aMat);
      micTip.position.set(r * 0.42, -r * 0.42, r * 0.88);
      h.add(micBand, micTip);
      res.head = h;

      // Piece 2: Flowing stage scarf + gold concert belt
      const t = track(new THREE.Group());
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(shoulderW * 0.48, 0.095, 10, 20), pMat);
      scarf.rotation.x = Math.PI / 2 + 0.15;
      scarf.position.set(0, torsoH * 0.92, 0.05);
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(shoulderW * 0.56, shoulderW * 0.58, 0.14, 16), aMat);
      belt.position.set(0, torsoH * 0.15, 0);
      t.add(scarf, belt);
      res.torso = t;

      // Piece 3: Dramatic long crimson-black concert coat tails + scarf tail
      const b = track(new THREE.Group());
      const coat = new THREE.Mesh(
        new THREE.CylinderGeometry(shoulderW * 0.86, shoulderW * 1.15, torsoH * 1.45, 12, 1, true, Math.PI * 0.65, Math.PI * 0.7),
        pMat
      );
      coat.position.set(0, torsoH * 0.25, -0.08);
      const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.18, torsoH * 0.85, 0.05), pMat);
      scarfTail.position.set(-shoulderW * 0.38, torsoH * 0.46, -0.3);
      scarfTail.rotation.z = -0.18;
      scarfTail.rotation.x = 0.2;
      b.add(coat, scarfTail);
      res.back = b;
      break;
    }

    case 'dressrosa_gladiator': {
      res.hideHeadwear = true;
      // Piece 1: Gladiator spartan helmet + red plume!
      const h = track(new THREE.Group());
      const bronzeMat = makeKitMat(0xd97706);
      const plumeMat = makeKitMat(0xdc2626);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(r * 1.1, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
        bronzeMat
      );
      dome.position.y = r * 0.04;
      const crest = new THREE.Mesh(new THREE.BoxGeometry(0.1, r * 0.65, r * 1.85), plumeMat);
      crest.position.set(0, r * 0.95, -0.05);
      h.add(dome, crest);
      res.head = h;

      // Piece 2: Gladiator chest strap + heavy bronze shoulder pauldron
      const t = track(new THREE.Group());
      const strap = new THREE.Mesh(new THREE.BoxGeometry(shoulderW * 1.4, 0.13, 0.58), bronzeMat);
      strap.position.set(0, torsoH * 0.55, 0);
      strap.rotation.z = 0.45;
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(shoulderW * 0.42, 12, 10), bronzeMat);
      pauldron.position.set(shoulderW * 0.72, torsoH * 0.85, 0);
      t.add(strap, pauldron);
      res.torso = t;

      // Piece 3: Short colosseum red cape on the back
      const b = track(new THREE.Group());
      const cape = new THREE.Mesh(new THREE.BoxGeometry(shoulderW * 1.25, torsoH * 1.05, 0.06), plumeMat);
      cape.position.set(0, torsoH * 0.42, -0.32);
      cape.rotation.x = 0.14;
      b.add(cape);
      res.back = b;
      break;
    }

    case 'whole_cake_tux': {
      res.hideHeadwear = true;
      // Piece 1: Tall gangster/royal silk top hat with ribbon
      const h = track(new THREE.Group());
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.55, r * 1.55, 0.05, 18), sMat);
      brim.position.y = r * 0.72;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, r * 0.9, r * 1.25, 18), sMat);
      crown.position.y = r * 1.32;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r * 0.94, r * 0.22, 18), aMat);
      band.position.y = r * 0.88;
      h.add(brim, crown, band);
      res.head = h;

      // Piece 2: Oversized velvet bow tie & waistcoat lapels
      const t = track(new THREE.Group());
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 6), aMat);
        wing.rotation.z = side * (Math.PI / 2);
        wing.position.set(side * 0.09, torsoH * 0.88, 0.28);
        t.add(wing);
      }
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), aMat);
      knot.position.set(0, torsoH * 0.88, 0.29);
      t.add(knot);
      res.torso = t;

      // Piece 3: Split formal tuxedo tails on the back
      const b = track(new THREE.Group());
      for (const side of [-1, 1]) {
        const tail = new THREE.Mesh(new THREE.BoxGeometry(shoulderW * 0.45, torsoH * 0.9, 0.05), pMat);
        tail.position.set(side * shoulderW * 0.28, -torsoH * 0.08, -0.28);
        tail.rotation.x = 0.16;
        b.add(tail);
      }
      res.back = b;
      break;
    }

    case 'winter_drum': {
      res.hideHeadwear = true;
      // Piece 1: Fluffy Drum Island snow hood & fur trim
      const h = track(new THREE.Group());
      const furMat = makeKitMat(0xf8fafc);
      const hood = new THREE.Mesh(
        new THREE.SphereGeometry(r * 1.18, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
        pMat
      );
      hood.position.set(0, r * 0.05, -0.04);
      const furTrim = new THREE.Mesh(new THREE.TorusGeometry(r * 1.12, 0.12, 10, 20), furMat);
      furTrim.position.set(0, 0.02, r * 0.18);
      h.add(hood, furTrim);
      res.head = h;

      // Piece 2: Thick cozy winter wool scarf wrapped around chest
      const t = track(new THREE.Group());
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(shoulderW * 0.52, 0.13, 10, 22), aMat);
      scarf.rotation.x = Math.PI / 2 + 0.12;
      scarf.position.set(0, torsoH * 0.9, 0.04);
      const frontTail = new THREE.Mesh(new THREE.BoxGeometry(0.18, torsoH * 0.48, 0.07), aMat);
      frontTail.position.set(shoulderW * 0.25, torsoH * 0.65, 0.28);
      t.add(scarf, frontTail);
      res.torso = t;

      // Piece 3: Padded winter mittens on both hands!
      const hl = track(new THREE.Group());
      const mL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), furMat);
      mL.position.set(0, -0.36, 0);
      hl.add(mL);
      const hr = track(new THREE.Group());
      const mR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), furMat);
      mR.position.set(0, -0.36, 0);
      hr.add(mR);
      res.handLeft = hl;
      res.handRight = hr;
      break;
    }

    case 'marineford_war': {
      // Piece 1: Forehead bandage / battle mark
      const h = track(new THREE.Group());
      const bandageMat = makeKitMat(0xe2e8f0);
      const headWrap = new THREE.Mesh(new THREE.TorusGeometry(r * 1.03, 0.055, 8, 20), bandageMat);
      headWrap.rotation.x = Math.PI / 2 - 0.15;
      headWrap.position.y = r * 0.48;
      h.add(headWrap);
      res.head = h;

      // Piece 2: Wrapped war chest bandages + scarred sash
      const t = track(new THREE.Group());
      for (let i = 0; i < 3; i++) {
        const wrap = new THREE.Mesh(
          new THREE.CylinderGeometry(shoulderW * 0.58, shoulderW * 0.56, 0.1, 16, 1, true),
          bandageMat
        );
        wrap.position.set(0, torsoH * (0.28 + i * 0.18), 0.02);
        wrap.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.14;
        t.add(wrap);
      }
      res.torso = t;

      // Piece 3: Tattered Marineford battle cloak
      const b = track(new THREE.Group());
      for (let s = -1; s <= 1; s++) {
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(shoulderW * 0.42, torsoH * (1.15 - Math.abs(s) * 0.15), 0.05),
          sMat
        );
        strip.position.set(s * shoulderW * 0.4, torsoH * 0.35, -0.3);
        strip.rotation.x = 0.18 + Math.abs(s) * 0.05;
        b.add(strip);
      }
      res.back = b;
      break;
    }

    case 'conqueror_cape':
    case 'emperor_gold_suit': {
      res.hideHeadwear = true;
      const isGold = kit === 'emperor_gold_suit';
      const crownMat = makeKitMat(isGold ? 0xfacc15 : 0xa855f7, isGold ? 0xf59e0b : 0x9333ea, 0.45);
      // Piece 1: Emperor Crown
      const h = track(new THREE.Group());
      const circlet = new THREE.Mesh(new THREE.TorusGeometry(r * 1.04, 0.06, 8, 20), crownMat);
      circlet.rotation.x = Math.PI / 2;
      circlet.position.y = r * 0.72;
      h.add(circlet);
      for (let s = 0; s < 5; s++) {
        const a = (s / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, r * 0.55, 6), crownMat);
        spike.position.set(Math.cos(a) * r * 0.92, r * 0.98, Math.sin(a) * r * 0.92);
        h.add(spike);
      }
      res.head = h;

      // Piece 2: Imperial Shoulder Pauldrons
      const t = track(new THREE.Group());
      for (const side of [-1, 1]) {
        const sh = new THREE.Mesh(new THREE.SphereGeometry(shoulderW * 0.44, 12, 10), crownMat);
        sh.position.set(side * shoulderW * 0.72, torsoH * 0.88, 0);
        t.add(sh);
      }
      res.torso = t;

      // Piece 3: Grand Admiral/Emperor Draped Cape + glowing Haki Halo ring on back
      const b = track(new THREE.Group());
      const cape = new THREE.Mesh(new THREE.BoxGeometry(shoulderW * 1.75, torsoH * 1.45, 0.07), pMat);
      cape.position.set(0, torsoH * 0.36, -0.32);
      cape.rotation.x = 0.12;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(shoulderW * 0.95, 0.045, 8, 28), crownMat);
      halo.position.set(0, torsoH * 0.95, -0.4);
      b.add(cape, halo);
      res.back = b;
      break;
    }
  }

  return res;
}
