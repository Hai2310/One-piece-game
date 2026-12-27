import React, { useEffect, useRef } from 'react';
import type { MapDuelRound, RpsThrow } from '../../../shared/mapDuel';
import { drawHand, drawSheet, mixPose, POSES, snipPose, type HandLook, type HandPose } from './handArt';

/** Moments of the duel that deserve a sound. */
export type DuelCue = 'beat' | 'clash' | 'snip' | 'win' | 'tie';

const W = 1200, H = 440, CX = 600, CY = 236, SIZE = 1.3;
const BEAT = 330, WIND = BEAT * 3, THRUST = WIND + 150, HIT = THRUST + 110, ACT = HIT + 90;
const LOOKS: readonly [HandLook, HandLook] = [
  { coat: '#1e6fd6', coatDark: '#134a9a', trim: '#ffd15c' },
  { coat: '#d4274a', coatDark: '#8f1230', trim: '#ffe3a1' },
];
/** How far from the middle the wrist stands when the tip of the hand meets the other one. */
const REACH: Record<RpsThrow, number> = { ROCK: 152, SCISSORS: 236, PAPER: 262 };
const WORDS = { vi: { SCISSORS: 'KÉO', ROCK: 'BÚA', PAPER: 'BAO' }, en: { SCISSORS: 'SCISSORS', ROCK: 'ROCK', PAPER: 'PAPER' } } as const;
const CALLS: readonly RpsThrow[] = ['SCISSORS', 'ROCK', 'PAPER'];
const VERDICT = {
  vi: { ROCK: 'BÚA ĐẬP GÃY KÉO!', SCISSORS: 'KÉO CẮT TOẠC BAO!', PAPER: 'BAO TRÓI CHẶT BÚA!' },
  en: { ROCK: 'ROCK SMASHES SCISSORS!', SCISSORS: 'SCISSORS CUT PAPER!', PAPER: 'PAPER WRAPS ROCK!' },
} as const;

const clamp = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const span = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
const out = (k: number) => 1 - (1 - k) ** 3;
const inn = (k: number) => k * k * k;
const back = (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

interface Bit { kind: 'spark' | 'shard' | 'scrap' | 'ember'; x: number; y: number; vx: number; vy: number; r: number; spin: number; life: number; age: number; size: number; color: string }
interface Side { gap: number; y: number; rot: number; pose: HandPose; look: HandLook; swell: number }

class DuelScene {
  private bits: Bit[] = [];
  private time = 0;
  private at = -1; // ms since the hands started to swing, -1 while the captains think
  private shake = 0;
  private punch = 0;
  private locked = [0, 0];
  private fired = new Set<string>();
  private round: MapDuelRound | null = null;
  ready: readonly [boolean, boolean] = [false, false];

  constructor(private readonly words: 'vi' | 'en', private readonly calm: boolean, private readonly cue: (c: DuelCue) => void) {}

  play(round: MapDuelRound | null) {
    if (round === this.round) return;
    this.round = round;
    this.at = round ? 0 : -1;
    this.fired.clear();
    if (!round) this.locked = [0, 0];
  }

  private once(key: string, when: number, run: () => void) {
    if (this.at < when || this.fired.has(key)) return;
    this.fired.add(key);
    run();
  }

  private burst(kind: Bit['kind'], n: number, x: number, y: number, speed: number, colors: readonly string[], size: number, aim = 0, cone = Math.PI) {
    for (let i = 0; i < (this.calm ? n >> 1 : n); i++) {
      const a = aim + (Math.random() * 2 - 1) * cone, v = speed * (0.35 + Math.random() * 0.9);
      this.bits.push({ kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * 6.3, spin: (Math.random() - 0.5) * 14, life: 0.5 + Math.random() * 0.8, age: 0, size: size * (0.5 + Math.random()), color: colors[i % colors.length] });
    }
  }

  step(dt: number) {
    this.time += dt;
    this.shake *= Math.exp(-dt * 9);
    this.punch *= Math.exp(-dt * 7);
    for (const i of [0, 1]) this.locked[i] = this.ready[i] ? Math.min(1, this.locked[i] + dt * 4) : Math.max(0, this.locked[i] - dt * 4);
    if (Math.random() < dt * 16) this.bits.push({ kind: 'ember', x: Math.random() * W, y: H + 12, vx: (Math.random() - 0.5) * 40, vy: -60 - Math.random() * 90, r: 0, spin: 0, life: 2.6, age: 0, size: 2 + Math.random() * 3.4, color: Math.random() < 0.5 ? '#7dd3fc' : '#fda4af' });
    this.bits = this.bits.filter((b) => {
      b.age += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.r += b.spin * dt;
      if (b.kind !== 'ember') { b.vy += (b.kind === 'scrap' ? 260 : 900) * dt; b.vx *= Math.exp(-dt * (b.kind === 'scrap' ? 2.4 : 0.8)); }
      return b.age < b.life;
    });
    const r = this.round;
    if (!r || this.at < 0) return;
    // the hands stop for a blink when they meet
    this.at += dt * 1000 * (this.at > HIT && this.at < ACT ? 0.55 : 1);
    for (const i of [0, 1, 2]) this.once(`beat${i}`, BEAT * i + BEAT * 0.62, () => { this.shake += 5; this.cue('beat'); });
    this.once('hit', HIT, () => {
      this.shake += 26; this.punch = 1; this.cue(r.winner ? 'clash' : 'tie');
      this.burst('spark', 46, CX, CY, 900, ['#fff7d6', '#fde047', '#7dd3fc', '#fda4af'], 5);
    });
    if (!r.winner) return;
    const dir = r.winner === 1 ? 1 : -1, hand = r.winner === 1 ? r.team1 : r.team2;
    if (hand === 'ROCK') this.once('break', ACT + 60, () => { this.shake += 18; this.burst('shard', 34, CX + dir * 30, CY - 16, 760, ['#e0f2fe', '#7dd3fc', '#ffffff', '#94a3b8'], 17, dir > 0 ? -0.5 : Math.PI + 0.5, 1.1); });
    if (hand === 'SCISSORS') for (const [i, when] of [ACT + 90, ACT + 330].entries()) this.once(`snip${i}`, when, () => { this.shake += 10; this.cue('snip'); this.burst('scrap', 18, CX + dir * 60, CY - 10, 380, ['#fff4d2', '#f3d79a', '#e2b06a'], 13); });
    if (hand === 'PAPER') this.once('wrap', ACT + 300, () => { this.shake += 12; this.cue('snip'); this.burst('scrap', 16, CX + dir * 90, CY, 320, ['#fff4d2', '#f3d79a'], 9); });
    this.once('win', ACT + 760, () => { this.cue('win'); this.burst('spark', 34, CX - dir * 260, CY - 60, 620, ['#fde047', '#fff7d6', '#fbbf24'], 5, -Math.PI / 2, 1.2); });
  }

  /** Where both hands are at this moment. */
  private sides(): [Side, Side] {
    const t = this.at, r = this.round;
    const rest = (i: 0 | 1): Side => {
      const lock = this.locked[i], beat = Math.sin(this.time * (2.1 + i * 0.13) + i * 2.4);
      return { gap: 318 - lock * 34, y: beat * 9 * (1 - lock * 0.7), rot: beat * 0.045 * (1 - lock * 0.6), pose: POSES.ROCK, look: LOOKS[i], swell: 1 + Math.sin(lock * Math.PI) * 0.16 + lock * 0.05 };
    };
    if (!r || t < 0) return [rest(0), rest(1)];
    const one = (i: 0 | 1): Side => {
      const mine = i === 0 ? r.team1 : r.team2, won = r.winner === i + 1, tie = r.winner === 0;
      const s: Side = { gap: 300, y: 0, rot: 0, pose: POSES.ROCK, look: { ...LOOKS[i] }, swell: 1.03 };
      if (t < WIND) {
        const k = (t % BEAT) / BEAT, up = k < 0.55 ? out(k / 0.55) : 1 - inn((k - 0.55) / 0.16 > 1 ? 1 : (k - 0.55) / 0.16);
        s.y = -92 * up + (k > 0.71 ? Math.sin(((k - 0.71) / 0.29) * Math.PI) * 16 : 0);
        s.rot = -0.34 * up;
        return s;
      }
      const wind = out(span(t, WIND, THRUST)), go = span(t, THRUST, HIT);
      s.gap = mix(mix(300, 420, wind), REACH[mine], inn(go) * 0.35 + out(go) * 0.65);
      s.rot = mix(-0.1 * wind, 0, go);
      s.pose = mixPose(POSES.ROCK, POSES[mine], out(span(t, THRUST - 20, HIT - 10)));
      if (mine === 'ROCK') s.look.iron = out(span(t, WIND, HIT));
      if (mine === 'SCISSORS') s.look.edge = span(t, THRUST, HIT);
      const a = t - ACT;
      if (a <= 0) return s;
      if (tie) {
        const k = out(clamp(a / 420)); s.gap += 96 * k; s.rot = -0.1 * k; s.y = Math.sin(clamp(a / 700) * Math.PI) * -14;
        return s;
      }
      const end = out(span(a, 700, 1100)); // winner up, loser down
      if (won) {
        if (mine === 'ROCK') s.gap = mix(s.gap, 74, back(clamp(a / 260)));
        if (mine === 'SCISSORS') { s.gap = mix(s.gap, 176, out(clamp(a / 420))); s.pose = snipPose(Math.abs(Math.cos((clamp(a / 480)) * Math.PI * 2))); }
        if (mine === 'PAPER') s.gap = mix(s.gap, 196, out(clamp(a / 300)));
        s.gap = mix(s.gap, 262, end); s.y = -34 * end; s.rot = -0.16 * end; s.swell = 1.03 + 0.09 * end;
      } else {
        const foe = i === 0 ? r.team2 : r.team1;
        if (foe === 'ROCK') { const k = back(clamp(a / 280)); s.gap += 118 * k; s.rot = 0.3 * k; s.pose = mixPose(POSES.SCISSORS, POSES.BROKEN, clamp(a / 90)); s.look.edge = 1 - clamp(a / 120); }
        if (foe === 'SCISSORS') { const k = out(span(a, 90, 520)); s.gap += 66 * k; s.pose = mixPose(POSES.PAPER, POSES.LIMP, k); s.rot = 0.14 * k; }
        if (foe === 'PAPER') { s.rot = Math.sin(a * 0.05) * 0.05 * span(a, 280, 420) * (1 - end); s.gap += 14 * span(a, 200, 400); }
        s.gap += 70 * end; s.y = 62 * end; s.rot += 0.12 * end; s.swell = 1.03 - 0.1 * end;
      }
      return s;
    };
    return [one(0), one(1)];
  }

  /** Fills the canvas; the hands meet in the middle of `box`. */
  draw(c: CanvasRenderingContext2D, w: number, h: number, box: { x: number; y: number; w: number; h: number }) {
    const t = this.at, r = this.round, k = Math.min(box.w / 1010, box.h / (H - 40)), won = r?.winner ? (r.winner === 1 ? 1 : -1) : 0;
    const verdict = r ? out(span(t, ACT + 620, ACT + 1050)) : 0;
    const quake = this.calm ? 0 : this.shake;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.save();
    const zoom = k * (1 + (this.calm ? 0 : this.punch * 0.05));
    const mx = box.x + box.w / 2, my = box.y + box.h / 2;
    c.translate(mx + (Math.random() - 0.5) * quake, my + (Math.random() - 0.5) * quake);
    c.scale(zoom, zoom);
    c.translate(-CX, -H / 2);
    const x0 = CX - mx / k - 60, x1 = CX + (w - mx) / k + 60, y0 = H / 2 - my / k - 60, y1 = H / 2 + (h - my) / k + 60;

    // two seas, split by a leaning line; the winner's colour floods over
    const lean = 70, cut = CX + won * verdict * 330 + Math.sin(this.time * 1.7) * 5;
    const half = (left: boolean) => {
      c.beginPath();
      if (left) { c.moveTo(x0, y0); c.lineTo(cut + lean, y0); c.lineTo(cut - lean, y1); c.lineTo(x0, y1); } else { c.moveTo(x1, y0); c.lineTo(cut + lean, y0); c.lineTo(cut - lean, y1); c.lineTo(x1, y1); }
      c.closePath();
    };
    const blue = c.createLinearGradient(x0, 0, cut, 0); blue.addColorStop(0, '#061a3d'); blue.addColorStop(0.55, '#0b4a9c'); blue.addColorStop(1, '#2aa4f4');
    const red = c.createLinearGradient(x1, 0, cut, 0); red.addColorStop(0, '#36061a'); red.addColorStop(0.55, '#97123a'); red.addColorStop(1, '#ff5470');
    half(true); c.fillStyle = blue; c.fill();
    half(false); c.fillStyle = red; c.fill();
    // turning rays
    c.save(); c.translate(CX, CY); c.rotate(this.time * 0.07);
    c.fillStyle = 'rgba(255,255,255,.055)';
    for (let i = 0; i < 14; i++) { c.rotate((Math.PI * 2) / 14); c.beginPath(); c.moveTo(0, 0); c.lineTo(1500, -118); c.lineTo(1500, 118); c.closePath(); c.fill(); }
    c.restore();
    // ink dots towards the edges
    c.fillStyle = 'rgba(4,8,20,.3)';
    for (let x = 0; x < 16; x++) for (let y = 0; y < Math.ceil((y1 - y0) / 34); y++) {
      const s = 9.5 * (1 - x / 16);
      for (const px of [x0 + 60 + x * 30 + (y % 2) * 15, x1 - 60 - x * 30 - (y % 2) * 15]) { c.beginPath(); c.arc(px, y0 + y * 34, s, 0, 7); c.fill(); }
    }
    // speed lines while the hands wind up and strike
    const rush = r ? span(t, WIND, THRUST) * (1 - span(t, ACT + 80, ACT + 420)) : 0;
    if (rush > 0) {
      c.save(); c.translate(CX, CY); c.fillStyle = `rgba(255,255,255,${0.5 * rush})`;
      for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.283 + Math.sin(i * 7.7 + Math.floor(this.time * 24)) * 0.05, from = 250 + ((i * 97) % 150); c.beginPath(); c.moveTo(Math.cos(a) * from, Math.sin(a) * from * 0.72); c.lineTo(Math.cos(a - 0.012) * 1400, Math.sin(a - 0.012) * 1400); c.lineTo(Math.cos(a + 0.012) * 1400, Math.sin(a + 0.012) * 1400); c.closePath(); c.fill(); }
      c.restore();
    }
    // lightning where the two sides touch
    const glow = 0.55 + 0.45 * Math.sin(this.time * 9) * 0.4 + this.punch;
    for (const [lw, col] of [[16 + this.punch * 26, `rgba(255,214,102,${0.3 * glow})`], [5 + this.punch * 9, '#fff6cf']] as const) {
      c.beginPath(); c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'miter';
      for (let i = 0; i <= 14; i++) { const f = i / 14, jig = i % 14 ? Math.sin(i * 12.9 + Math.floor(this.time * 13) * 1.7) * (11 + this.punch * 22) : 0; const x = mix(cut + lean, cut - lean, f) + jig, y = mix(y0, y1, f); if (i) c.lineTo(x, y); else c.moveTo(x, y); }
      c.stroke();
    }
    for (const b of this.bits) if (b.kind === 'ember') { c.globalAlpha = Math.sin(clamp(b.age / b.life) * Math.PI) * 0.8; c.fillStyle = b.color; c.beginPath(); c.arc(b.x, b.y, b.size, 0, 7); c.fill(); }
    c.globalAlpha = 1;

    const s = this.sides();
    const hand = (i: 0 | 1) => {
      const m = s[i], flip = i === 0 ? 1 : -1;
      c.save();
      c.translate(CX - flip * m.gap, CY + m.y); c.scale(flip * SIZE * m.swell, SIZE * m.swell);
      // swing around the elbow
      c.translate(-330, 90); c.rotate(m.rot); c.translate(330, -90);
      const lock = r ? 0 : this.locked[i];
      if (lock) { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(50, 0, 20, 50, 0, 175); g.addColorStop(0, i ? 'rgba(255,120,150,.75)' : 'rgba(90,200,255,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = lock * (0.75 + 0.25 * Math.sin(this.time * 8)); c.fillStyle = g; c.fillRect(-140, -190, 390, 380); c.restore(); }
      this.sheetBehind(c, i);
      drawHand(c, m.pose, m.look, 1300);
      c.restore();
    };
    // the losing hand lies behind the winning one
    if (r && r.winner === 1) { hand(1); hand(0); } else { hand(0); hand(1); }
    this.sheetInFront(c, s);
    this.effects(c, s, won, verdict);
    for (const b of this.bits) {
      if (b.kind === 'ember') continue;
      c.save(); c.globalAlpha = 1 - clamp((b.age / b.life - 0.6) / 0.4); c.translate(b.x, b.y); c.fillStyle = b.color; c.strokeStyle = '#1c0f1c'; c.lineWidth = 2.4;
      if (b.kind === 'spark') { c.rotate(Math.atan2(b.vy, b.vx)); c.beginPath(); c.moveTo(b.size * 5, 0); c.lineTo(0, b.size * 0.7); c.lineTo(-b.size * 5, 0); c.lineTo(0, -b.size * 0.7); c.closePath(); c.fill(); }
      else { c.rotate(b.r); c.beginPath(); if (b.kind === 'shard') { c.moveTo(b.size, 0); c.lineTo(-b.size * 0.6, b.size * 0.5); c.lineTo(-b.size * 0.4, -b.size * 0.7); } else { const f = Math.cos(b.age * 9 + b.r); c.moveTo(-b.size, -b.size * 0.6 * f); c.lineTo(b.size, -b.size * 0.7 * f); c.lineTo(b.size * 0.8, b.size * 0.6 * f); c.lineTo(-b.size * 0.9, b.size * 0.7 * f); } c.closePath(); c.stroke(); c.fill(); }
      c.restore();
    }
    this.titles(c, won);
    c.restore();
  }

  /** The paper a hand holds up, drawn in the space of that hand. */
  private sheetBehind(c: CanvasRenderingContext2D, i: 0 | 1) {
    const r = this.round, t = this.at;
    if (!r || (i === 0 ? r.team1 : r.team2) !== 'PAPER') return;
    const open = back(span(t, THRUST, HIT)), foe = i === 0 ? r.team2 : r.team1;
    const gone = r.winner === 0 ? 0 : foe === 'SCISSORS' ? (t > ACT + 90 ? 1 : 0) : t > ACT ? 1 : 0;
    if (open <= 0 || gone) return;
    c.save(); c.translate(128, -8); c.rotate(0.1); c.scale(open, open); drawSheet(c, 250, this.time); c.restore();
  }

  private sheetInFront(c: CanvasRenderingContext2D, s: [Side, Side]) {
    const r = this.round, t = this.at, a = t - ACT;
    if (!r?.winner || a < 0) return;
    const wi = (r.winner - 1) as 0 | 1, li = (1 - wi) as 0 | 1, hand = wi === 0 ? r.team1 : r.team2, dir = wi === 0 ? 1 : -1;
    if (hand === 'SCISSORS' && a > 90) {
      // two halves drift apart
      const k = out(span(a, 90, 900)), fall = inn(span(a, 420, 1500));
      for (const up of [-1, 1]) {
        c.save(); c.globalAlpha = 1 - span(a, 1000, 1500);
        c.translate(CX + dir * (96 + 40 * k), CY - 12 + up * 46 * k + 260 * fall); c.rotate(dir * up * 0.34 * k); c.scale(dir * SIZE, SIZE);
        c.beginPath(); c.rect(-200, up < 0 ? -200 : 0, 400, 200); c.clip();
        drawSheet(c, 250, this.time); c.restore();
      }
    }
    if (hand === 'PAPER') {
      const fly = out(span(a, 0, 240)), wrap = out(span(a, 170, 420)), l = s[li];
      const fromX = CX - dir * (s[wi].gap - 128 * SIZE), toX = CX + dir * (l.gap - 66 * SIZE);
      c.save(); c.translate(mix(fromX, toX, fly), mix(CY - 10, CY + l.y - 2, fly)); c.rotate(dir * (0.1 + l.rot)); c.scale(dir * SIZE, SIZE); drawSheet(c, mix(250, 218, wrap), this.time, wrap); c.restore();
    }
  }

  private effects(c: CanvasRenderingContext2D, s: [Side, Side], won: number, verdict: number) {
    const t = this.at, r = this.round;
    if (!r) return;
    // the clash: a star and two rings, short enough to keep the hands visible
    const hit = span(t, HIT - 10, HIT + 330);
    if (hit > 0 && hit < 1) {
      c.save(); c.translate(CX, CY); c.globalAlpha = 1 - hit;
      c.fillStyle = '#fff8dc'; c.beginPath();
      for (let i = 0; i < 24; i++) { const a = (i / 24) * 6.283 + 0.13, q = (i % 2 ? 46 : 150 + ((i * 53) % 90)) * (0.5 + out(hit) * 0.9); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
      c.closePath(); c.fill(); c.strokeStyle = '#fbbf24'; c.lineWidth = 5; c.stroke();
      for (const [q, col] of [[1, '#fff'], [0.72, '#fde047']] as const) { c.beginPath(); c.ellipse(0, 0, out(hit) * 430 * q, out(hit) * 250 * q, 0, 0, 7); c.strokeStyle = col; c.lineWidth = 13 * (1 - hit); c.stroke(); }
      c.restore();
    }
    if (won && (won === 1 ? r.team1 : r.team2) === 'SCISSORS') for (const when of [ACT + 80, ACT + 320]) {
      const q = span(t, when, when + 260); if (q <= 0 || q >= 1) continue;
      c.save(); c.translate(CX + won * 60, CY - 14); c.rotate(won * -0.05); c.globalAlpha = 1 - q; const l = 420 * out(q);
      for (const [wd, col] of [[22, '#38e1ff'], [9, '#ffffff']] as const) { c.fillStyle = col; c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, -wd, l, 0); c.quadraticCurveTo(0, wd, -l, 0); c.fill(); }
      c.restore();
    }
    // the prize: the winner's hand holds the sea chart
    if (won && verdict > 0) {
      const i = won === 1 ? 0 : 1, m = s[i], k = back(span(t, ACT + 760, ACT + 1050)); if (k <= 0) return;
      c.save(); c.translate(CX - won * (m.gap - 66), CY + m.y - 150); c.scale(k, k);
      c.save(); c.globalCompositeOperation = 'lighter'; c.rotate(this.time * 0.8);
      const g = c.createRadialGradient(0, 0, 10, 0, 0, 130); g.addColorStop(0, 'rgba(255,214,102,.75)'); g.addColorStop(1, 'rgba(255,170,40,0)'); c.fillStyle = g; c.beginPath();
      for (let j = 0; j < 20; j++) { const a = (j / 20) * 6.283; c.lineTo(Math.cos(a) * (j % 2 ? 62 : 132), Math.sin(a) * (j % 2 ? 62 : 132)); }
      c.closePath(); c.fill(); c.restore();
      c.rotate(Math.sin(this.time * 2.4) * 0.09); drawSheet(c, 128, this.time); c.restore();
    }
  }

  private word(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, scale: number, alpha: number, fill: readonly [string, string]) {
    c.save(); c.translate(x, y); c.transform(1, 0, -0.16, 1, 0, 0); c.scale(scale, scale); c.globalAlpha = alpha;
    c.font = `700 ${size}px Oswald, "Plus Jakarta Sans", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.strokeStyle = '#120a18'; c.lineWidth = size * 0.26; c.strokeText(text, 0, size * 0.05);
    const g = c.createLinearGradient(0, -size / 2, 0, size / 2); g.addColorStop(0, fill[0]); g.addColorStop(1, fill[1]);
    c.strokeStyle = '#fff'; c.lineWidth = size * 0.09; c.strokeText(text, 0, 0); c.fillStyle = g; c.fillText(text, 0, 0); c.restore();
  }

  private titles(c: CanvasRenderingContext2D, won: number) {
    const t = this.at, r = this.round;
    if (!r) return;
    const y = 70;
    CALLS.forEach((call, i) => {
      const from = BEAT * i + BEAT * 0.55, k = span(t, from, from + 120), end = i === 2 ? HIT + 60 : from + BEAT;
      if (t < from || t > end) return;
      this.word(c, `${WORDS[this.words][call]}${i === 2 ? '!' : ''}`, CX, y, i === 2 ? 104 : 84, mix(1.9, 1, out(k)), Math.min(1, k * 2), i === 2 ? ['#fff3b0', '#f59e0b'] : ['#ffffff', '#c7d2fe']);
    });
    const from = ACT + 300, k = span(t, from, from + 180);
    if (k <= 0) return;
    if (!won) this.word(c, this.words === 'vi' ? 'HÒA! RA LẠI' : 'TIE! AGAIN', CX, y, 92, mix(1.8, 1, out(k)), k, ['#ffffff', '#a5b4fc']);
    else this.word(c, VERDICT[this.words][won === 1 ? r.team1 : r.team2], CX, 400, 62, mix(1.7, 1, out(k)), k, ['#fff3b0', '#f59e0b']);
  }
}

/** The two hands of the captains: they swing three times, strike, and the better hand finishes the other. */
export const RpsStage: React.FC<{
  lang: 'vi' | 'en';
  ready: readonly [boolean, boolean];
  /** The throws once both are in; null while the captains think. */
  reveal: MapDuelRound | null;
  onCue?: (cue: DuelCue) => void;
  className?: string;
  children?: React.ReactNode;
}> = ({ lang, ready, reveal, onCue, className, children }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frameBox = useRef<HTMLDivElement>(null);
  const scene = useRef<DuelScene | null>(null);
  const cue = useRef(onCue);
  cue.current = onCue;

  useEffect(() => {
    const el = canvas.current, ctx = el?.getContext('2d');
    if (!el || !ctx) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const s = (scene.current = new DuelScene(lang, calm, (c) => cue.current?.(c)));
    let frame = 0, last = performance.now(), box = { x: 0, y: 0, w: 1, h: 1 };
    const fit = () => {
      const r = el.getBoundingClientRect(), b = (frameBox.current ?? el).getBoundingClientRect(), d = Math.min(1.5, window.devicePixelRatio || 1);
      const w = Math.max(2, Math.round(r.width * d)), h = Math.max(2, Math.round(r.height * d));
      if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
      box = { x: (b.left - r.left) * d, y: (b.top - r.top) * d, w: Math.max(2, b.width * d), h: Math.max(2, b.height * d) };
    };
    const watch = new ResizeObserver(fit); watch.observe(el); watch.observe(frameBox.current!); fit();
    const loop = (now: number) => {
      s.step(Math.min(0.05, (now - last) / 1000)); last = now;
      s.draw(ctx, el.width, el.height, box);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(frame); watch.disconnect(); scene.current = null; };
  }, [lang]);

  const key = reveal ? `${reveal.team1}${reveal.team2}${reveal.winner}` : '';
  const shown = useRef<{ key: string; round: MapDuelRound | null }>({ key: '', round: null });
  if (shown.current.key !== key) shown.current = { key, round: reveal };
  useEffect(() => { if (scene.current) scene.current.ready = ready; }, [ready]);
  useEffect(() => { scene.current?.play(shown.current.round); }, [key, lang]);

  return (
    <div ref={frameBox} className={`dm-stage ${className ?? ''}`}>
      <canvas ref={canvas} aria-hidden="true" />
      {children}
    </div>
  );
};

/** One hand on a button. It swings while the pointer is on it. */
export const HandPicture: React.FC<{ hand: RpsThrow; className?: string }> = ({ hand, className }) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current, ctx = el?.getContext('2d'), host = el?.closest('button') ?? el;
    if (!el || !ctx || !host) return;
    let frame = 0, on = false, swing = 0, last = performance.now(), time = 0;
    const look: HandLook = { coat: '#1e6fd6', coatDark: '#134a9a', trim: '#ffd15c', iron: hand === 'ROCK' ? 1 : 0, edge: hand === 'SCISSORS' ? 0.8 : 0 };
    const paint = () => {
      const d = Math.min(2, window.devicePixelRatio || 1), w = Math.round(el.clientWidth * d), h = Math.round(el.clientHeight * d);
      if (!w || !h) return;
      if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
      const k = Math.min(w / 330, h / 215);
      ctx.translate(w * 0.5, h * 0.54); ctx.scale(k, k); ctx.rotate(-0.12 - swing * 0.16 * Math.cos(time * 11)); ctx.translate(hand === 'ROCK' ? -38 : -72, 4);
      if (hand === 'PAPER') { ctx.save(); ctx.translate(112, -6); ctx.rotate(0.1); drawSheet(ctx, 205, time); ctx.restore(); }
      drawHand(ctx, hand === 'SCISSORS' ? snipPose(swing ? 0.5 + 0.5 * Math.cos(time * 13) : 1) : POSES[hand], look, 260);
    };
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
      swing = on ? Math.min(1, swing + dt * 6) : Math.max(0, swing - dt * 5);
      paint();
      frame = on || swing > 0 ? requestAnimationFrame(loop) : 0;
    };
    const start = () => { on = true; if (!frame) { last = performance.now(); frame = requestAnimationFrame(loop); } };
    const stop = () => { on = false; };
    host.addEventListener('pointerenter', start); host.addEventListener('pointerleave', stop);
    const watch = new ResizeObserver(paint); watch.observe(el); paint();
    return () => { cancelAnimationFrame(frame); watch.disconnect(); host.removeEventListener('pointerenter', start); host.removeEventListener('pointerleave', stop); };
  }, [hand]);
  return <canvas ref={canvas} className={className} aria-hidden="true" />;
};
