import { useEffect, useMemo, useRef, useState } from 'react';
import type { FighterId } from '../../shared/economyCatalog';
import { UNION, unionArt, unionPart, type UnionNet } from '../../shared/unions';
import type { UnionFilm } from '../game/types';
import { getCharacterSpec } from '../game/specsLoader';
import { brushOf, type Boom } from '../game/vfx/anime/brushes';
import { RAMPS, type Ramp } from '../game/vfx/anime/ramps';
import { useI18n } from '../i18n';
import { FILM, FRAG, VERT } from './unionSakugaShader';

const KIND: Record<Boom, number> = {
  fire: 0, magma: 0, volt: 1, haki: 1, galaxy: 1, cut: 2, claw: 2, water: 3, venom: 3, mochi: 3, ice: 4, rubber: 5, metal: 5, petal: 6, love: 6, leaf: 6, soul: 6, rainbow: 6,
  dark: 7, smoke: 7, light: 8, gold: 8, thread: 9, quake: 10, gravity: 10, nika: 12,
};
const rampOfHero = (id: FighterId, form: number, snake?: boolean): Ramp => { const { tone } = brushOf(id, form, undefined, snake); return typeof tone === 'string' ? RAMPS[tone] : tone; };
const css = (hex: number) => '#' + hex.toString(16).padStart(6, '0');
/** A colour of the hero that can be read on dark ink. */
const bright = (r: Ramp): string => css([r[2], r[3], r[1], r[0]].find((c) => ((c >> 16) & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + (c & 255) * 0.11 > 92) ?? 0xffffff);

/** The same hero in the same form always has the same sign. */
const seedOf = (m: UnionNet['members'][number]): number => { let h = m.form * 131 + (m.snake ? 77 : 7); for (const ch of m.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return ((h ^ (h >>> 13)) % 997) / 997; };

class Projector {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly at = new Map<string, WebGLUniformLocation | null>();
  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl2');
    this.gl = gl;
    const p = this.program = gl.createProgram()!;
    for (const [kind, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) { const s = gl.createShader(kind)!; gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  }
  private u(name: string) { let l = this.at.get(name); if (l === undefined) this.at.set(name, l = this.gl.getUniformLocation(this.program, name)); return l; }
  /** The graphics card has finished preparing the film (never waits for it). */
  get compiled(): boolean {
    const ext = this.gl.getExtension('KHR_parallel_shader_compile') as { COMPLETION_STATUS_KHR: number } | null;
    return !ext || !!this.gl.getProgramParameter(this.program, ext.COMPLETION_STATUS_KHR);
  }
  load(film: UnionFilm): void {
    const { gl } = this;
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.program) || 'film');
    gl.useProgram(this.program);
    const a = gl.getAttribLocation(this.program, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const ramps: number[] = [], kinds: number[] = [];
    // Two heroes: the first of them has two of the three pictures.
    const three = [0, 1, 2].map((i) => film.members[i] ?? film.members[0]);
    for (const m of three) {
      for (const hex of rampOfHero(m.id, m.form, m.snake).slice(0, 5)) ramps.push(((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255);
      kinds.push(KIND[brushOf(m.id, m.form, undefined, m.snake).boom]);
    }
    gl.uniform3fv(this.u('uRamp'), ramps);
    gl.uniform1iv(this.u('uKind'), kinds);
    gl.uniform3fv(this.u('uSeed'), three.map(seedOf));
    gl.uniform1i(this.u('uStrip'), film.own ? 0 : 1);
    gl.uniform1f(this.u('uBlow'), UNION.blow);
  }
  draw(t: number, w: number, h: number): void {
    const { gl, canvas } = this;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.uniform2f(this.u('uRes'), w, h);
    gl.uniform1f(this.u('uT'), t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  clear(): void { this.gl.clearColor(0, 0, 0, 0); this.gl.clear(this.gl.COLOR_BUFFER_BIT); }
  dispose(): void { this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

/** The film of the joint ultimate. Stays mounted through a 5v5, so that the picture is ready the moment it is needed. */
export function UnionSakuga({ film, low, full }: { film: UnionFilm | null; low: boolean; /** The player wants films on the whole screen. */ full: boolean }) {
  const { isEn } = useI18n();
  const canvas = useRef<HTMLCanvasElement | null>(null), projector = useRef<Projector | null | undefined>(undefined);
  const [done, setDone] = useState(''), own = !!film?.own && full, live = film && done !== film.key ? film : null;

  // Prepared in a quiet moment at the beginning of the match.
  useEffect(() => {
    const make = () => { if (projector.current !== undefined || !canvas.current) return; try { projector.current = new Projector(canvas.current); } catch (e) { console.warn('[union film] not available', e); projector.current = null; } };
    const id = window.setTimeout(make, 2500);
    return () => { window.clearTimeout(id); projector.current?.dispose(); projector.current = undefined; };
  }, []);

  useEffect(() => {
    if (!live || !canvas.current) return;
    if (projector.current === undefined) try { projector.current = new Projector(canvas.current); } catch (e) { console.warn('[union film] not available', e); projector.current = null; }
    const p = projector.current, shown = { ...live, own }, end = own ? UNION.blow + 1.3 : 3.2;
    let raf = 0, loaded = false;
    const frame = () => {
      const t = (performance.now() - live.at) / 1000;
      if (t > end) { p?.clear(); setDone(live.key); return; }
      if (p && canvas.current && (t < FILM.end + 0.05 || (t > UNION.blow - 0.05 && t < UNION.blow + 0.3))) try {
        if (!loaded && (p.compiled || t > 0.5)) { p.load(shown); loaded = true; }
        const r = canvas.current.getBoundingClientRect(), k = Math.min(1, (low ? 854 : 1440) / Math.max(1, r.width));
        if (loaded && r.width) p.draw(Math.max(0, t), Math.round(r.width * k), Math.round(r.height * k));
      } catch (e) { console.warn('[union film]', e); projector.current = null; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [live?.key, own]);

  const art = live && unionArt(live.members), skip = useMemo(() => (live ? Math.min(0, (live.at - performance.now()) / 1000) : 0), [live?.key]), late = (s: number) => ({ animationDelay: `${(s + skip).toFixed(3)}s` });
  return (
    <div data-testid="union-film" aria-hidden className={`fixed z-[60] pointer-events-none overflow-hidden ${own || !live ? 'inset-0' : 'left-1/2 top-[13vh] h-[17vh] w-[min(68vw,1180px)] -translate-x-1/2'} ${live ? '' : 'opacity-0'}`}>
      <canvas ref={canvas} className="absolute inset-0 h-full w-full" />
      {live && art && (
        <div key={live.key} className="absolute inset-0 font-impact uppercase">
          {live.members.map((m, i) => {
            const part = unionPart(m.id, m.form, m.snake), color = bright(rampOfHero(m.id, m.form, m.snake));
            return (
              <div key={m.uid} className={own ? 'union-name' : 'union-name union-name-strip'} style={{ left: `${(own ? 4 : 5) + i * 32}%`, ...late(own ? [0.12, FILM.second + 0.08, FILM.third + 0.08][i] : 0.18 + 0.09 * i) }}>
                <span className="union-art" style={{ color }}>{isEn ? part.en : part.vi}</span>
                <span className="union-who">{getCharacterSpec(m.id).name.replace(/\s*\(.*$/, '').replace(/ Sau Time-Skip.*$/, '')}</span>
              </div>
            );
          })}
          {own ? (
            <div className="union-title" style={late(FILM.whirl + 0.06)}>
              <span className="union-kicker">{isEn ? 'Joint Ultimate' : 'Hợp Kích Tam Tướng'}</span>
              <span className="union-main">{isEn ? art.en : art.vi}</span>
            </div>
          ) : (
            <div className="union-band" style={{ ...late(1.85), color: live.enemy ? '#ff8a8a' : '#9fe8ff' }}>{(live.enemy ? (isEn ? 'Enemy joint ultimate · ' : 'Địch hợp kích · ') : isEn ? 'Joint ultimate · ' : 'Hợp kích · ') + (isEn ? art.en : art.vi)}</div>
          )}
        </div>
      )}
    </div>
  );
}
