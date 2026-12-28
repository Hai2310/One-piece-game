import { readPad } from './PhoneControls';
import { ChainCover, StepCover } from './StepCover';
import { memo, useEffect, useRef, useState, type ComponentType, type CSSProperties, type PointerEvent as Press, type ReactNode } from 'react';
import type { MobaSummonerSpellId } from '../../shared/protocol';
import type { CharacterId, SkillSlot } from '../game/types';
import { CharacterPortrait } from './FighterEmblem';
import { SkillIcon, SkillPicture, type SkillGlyph } from './SkillIcon';
import type { SkillState } from './skillState';
import './touchHud.css';

/** What the engine offers to on-screen controls. All functions keep their identity. */
export interface TouchControls {
  use(on: boolean): void;
  move(dx: number, dz: number): void;
  attack(first: boolean): void;
  heavy(down: boolean): void;
  skill(slot: SkillSlot): void;
  jump(): void;
  /** Not in the 5v5. */
  dash(): void;
  guard(down: boolean): void;
  /** 'wait': the hero is still in another move, ask again. */
  aim(): 'open' | 'wait' | 'no';
  aimTo(dx: number, dy: number): void;
  cast(quick: boolean): void;
  cancelAim(): void;
}

/** Distance of a button's centre from the bottom right corner, in design pixels (844 x 390). */
const SPOT = {
  attack: [64, 62, 82],
  U_neutral: [162, 50, 58],
  I_neutral: [137, 127, 58],
  O_ult: [64, 162, 64],
  W_U: [225, 38, 46],
  S_U: [221, 99, 46],
  W_I: [194, 158, 46],
  S_I: [145, 202, 46],
  heavy: [80, 226, 44],
  summoner: [288, 40, 50],
  jump: [280, 100, 46],
  guard: [254, 160, 46],
} as const;

/** True on phones and tablets, where the finger is the main pointer. */
export function useTouchScreen(): boolean {
  const [touch, setTouch] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches);
  useEffect(() => {
    const query = window.matchMedia('(pointer: coarse)');
    const sync = () => setTouch(query.matches);
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);
  return touch;
}

const STICK_R = 58;
const HOLD_TO_AIM_MS = 140;
const AIM_DRAG = 78;

const spot = (id: keyof typeof SPOT, s: number): CSSProperties => {
  const [x, y, d] = SPOT[id];
  return { right: (x - d / 2) * s, bottom: (y - d / 2) * s, width: d * s, height: d * s };
};

/** Keeps the browser, the map below and the window listeners of the engine out of a button press. */
function hold(e: Press<HTMLElement>) {
  e.preventDefault();
  e.stopPropagation();
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {
    // The pointer is already gone.
  }
}

const Stick = memo(function Stick({ s, move }: { s: number; move: TouchControls['move'] }) {
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);
  const grab = useRef<{ id: number; x: number; y: number } | null>(null);

  const release = () => {
    grab.current = null;
    if (base.current) {
      base.current.style.transform = '';
      delete base.current.dataset.on;
    }
    if (knob.current) knob.current.style.transform = '';
    move(0, 0);
  };
  useEffect(() => () => move(0, 0), [move]);

  const steer = (e: Press<HTMLElement>) => {
    const g = grab.current;
    if (!g || g.id !== e.pointerId) return;
    const r = STICK_R * s;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    const len = Math.hypot(dx, dy);
    const k = len > r ? r / len : 1;
    if (knob.current) knob.current.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    // Full speed as soon as a direction is clear: the server expects walking, not creeping.
    if (len < r * 0.16) move(0, 0);
    else move(dx / len, dy / len);
  };

  return (
    <div
      className="th-zone"
      data-testid="touch-stick-zone"
      onPointerDown={(e) => {
        if (grab.current) return;
        hold(e);
        const el = base.current;
        if (!el) return;
        const box = el.getBoundingClientRect();
        const r = box.width / 2;
        const zone = e.currentTarget.getBoundingClientRect();
        const x = Math.max(zone.left + r * 0.9, Math.min(zone.right - r, e.clientX));
        const y = Math.max(zone.top + r, Math.min(zone.bottom - r * 0.9, e.clientY));
        el.style.transform = `translate(${x - box.left - r}px, ${y - box.top - r}px)`;
        el.dataset.on = 'true';
        grab.current = { id: e.pointerId, x, y };
        steer(e);
      }}
      onPointerMove={(e) => {
        e.stopPropagation();
        steer(e);
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        if (grab.current?.id === e.pointerId) release();
      }}
      onPointerCancel={(e) => {
        e.stopPropagation();
        if (grab.current?.id === e.pointerId) release();
      }}
      onLostPointerCapture={(e) => {
        if (grab.current?.id === e.pointerId) release();
      }}
    >
      <div ref={base} className="th-stick" style={{ width: STICK_R * 2 * s, height: STICK_R * 2 * s, left: 30 * s, bottom: 26 * s }}>
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r="46" />
          <circle className="th-stick-in" cx="50" cy="50" r="34" />
          <path d="M50 7l5 9H45zM50 93l5-9H45zM7 50l9-5v10zM93 50l-9-5v10z" />
        </svg>
        <div ref={knob} className="th-knob" />
      </div>
    </div>
  );
});

function Sweep({ cd, max }: { cd: number; max: number }) {
  if (cd <= 0.05) return null;
  return (
    <>
      <span className="th-sweep" style={{ ['--a' as string]: Math.min(360, (cd / Math.max(0.5, max)) * 360) + 'deg' }} />
      <span className="th-cd">{cd < 10 ? cd.toFixed(1) : Math.ceil(cd)}</span>
    </>
  );
}

const Skill = memo(
  function Skill(p: {
    slot: SkillSlot;
    s: number;
    st: SkillState;
    kind: SkillGlyph;
    art?: string;
    tint: string;
    label: string;
    onPress: (slot: SkillSlot) => void;
  }) {
    const { st } = p;
    return (
      <button
        type="button"
        tabIndex={-1}
        className="th-btn"
        data-testid={`touch-skill-${p.slot}`}
        data-ready={st.ready}
        data-rank={st.isSuper ? 'super' : st.isEx ? 'ex' : undefined}
        data-next={!!st.next}
        aria-label={p.label}
        style={spot(p.slot, p.s)}
        onPointerDown={(e) => {
          hold(e);
          p.onPress(p.slot);
        }}
        onPointerUp={(e) => e.stopPropagation()}
      >
        <SkillIcon kind={p.kind} tint={p.tint} art={p.art} />
        <Sweep cd={st.onCooldown ? st.cd : 0} max={st.maxCd} />
        {st.chain && <ChainCover press={st.chain} round />}
      </button>
    );
  },
  (a, b) =>
    a.s === b.s && a.kind === b.kind && a.art === b.art && a.tint === b.tint && a.label === b.label && a.onPress === b.onPress &&
    a.st.chain === b.st.chain && a.st.ready === b.st.ready && a.st.next === b.st.next && a.st.isEx === b.st.isEx && a.st.isSuper === b.st.isSuper &&
    Math.round(a.st.cd * 10) === Math.round(b.st.cd * 10)
);

function Ultimate({
  s, st, id, formId, gear5, art, en, label, controls, onAim,
}: {
  s: number; st: SkillState; id: CharacterId; formId: string; gear5: boolean; art?: string; en: boolean; label: string;
  controls: TouchControls; onAim: (on: boolean) => void;
}) {
  const press = useRef<{ id: number; x: number; y: number; timer: number; open: boolean; tried: boolean } | null>(null);
  const [aim, setAim] = useState<{ x: number; y: number; off: boolean } | null>(null);
  const cancel = useRef<HTMLDivElement>(null);

  const open = () => {
    const p = press.current;
    if (!p || p.tried) return;
    window.clearTimeout(p.timer);
    const state = controls.aim();
    if (state === 'wait') {
      p.timer = window.setTimeout(open, 60);
      return;
    }
    p.tried = true;
    p.open = state === 'open';
    if (p.open) {
      setAim({ x: 0, y: 0, off: false });
      onAim(true);
    }
  };
  const drag = (e: Press<HTMLElement>) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (!p.tried && Math.hypot(dx, dy) > 12) open();
    if (!p.open) return;
    const r = AIM_DRAG * s;
    const len = Math.hypot(dx, dy);
    const k = len > r ? r / len : 1;
    const box = cancel.current?.getBoundingClientRect();
    const off = !!box && Math.hypot(e.clientX - (box.left + box.width / 2), e.clientY - (box.top + box.height / 2)) < box.width * 0.75;
    controls.aimTo((dx * k) / r, (dy * k) / r);
    setAim({ x: dx * k, y: dy * k, off });
  };
  const end = (e: Press<HTMLElement>, cast: boolean) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    window.clearTimeout(p.timer);
    press.current = null;
    if (p.open) {
      if (cast && !aim?.off) controls.cast(false);
      else controls.cancelAim();
      setAim(null);
      onAim(false);
    } else if (cast && !p.tried) controls.cast(true);
  };
  useEffect(
    () => () => {
      if (!press.current) return;
      window.clearTimeout(press.current.timer);
      if (press.current.open) controls.cancelAim();
    },
    [controls]
  );

  const [x, y] = SPOT.O_ult;
  return (
    <>
      {aim && (
        <>
          <div
            className="th-aim"
            style={{ right: (x - AIM_DRAG) * s, bottom: (y - AIM_DRAG) * s, width: AIM_DRAG * 2 * s, height: AIM_DRAG * 2 * s }}
          >
            <i style={{ transform: `translate(${aim.x}px, ${aim.y}px)` }} />
          </div>
          <div ref={cancel} className="th-cancel" data-on={aim.off} style={{ right: 176 * s, bottom: 262 * s, width: 54 * s, height: 54 * s }}>
            ✕<small>{en ? 'Cancel' : 'Huỷ'}</small>
          </div>
        </>
      )}
      <button
        type="button"
        tabIndex={-1}
        className="th-btn th-ult"
        data-testid="touch-skill-O_ult"
        data-ready={st.ready}
        data-aiming={!!aim}
        aria-label={label}
        style={spot('O_ult', s)}
        onPointerDown={(e) => {
          if (press.current) return;
          hold(e);
          press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, open: false, tried: false, timer: window.setTimeout(open, HOLD_TO_AIM_MS) };
        }}
        onPointerMove={(e) => {
          e.stopPropagation();
          drag(e);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          end(e, true);
        }}
        onPointerCancel={(e) => {
          e.stopPropagation();
          end(e, false);
        }}
      >
        <SkillPicture art={art}>
          <CharacterPortrait id={id} formId={formId} isGear5={gear5} alt="" className="th-face" imgClassName="h-full w-full object-cover object-[50%_15%]" />
        </SkillPicture>
        {!st.levelLocked && <Sweep cd={st.onCooldown ? st.cd : 0} max={st.maxCd} />}
        {st.levelLocked && <span className="th-lock">{en ? 'LV 4' : 'CẤP 4'}</span>}
        {st.again && <StepCover press={st.again} round />}
        {!st.levelLocked && !st.again && st.stacksNeeded > 0 && !st.onCooldown && (
          <span className="th-tag">{st.stacks}/{st.stacksNeeded}</span>
        )}
      </button>
    </>
  );
}

const Attack = memo(function Attack({
  s, kind, tint, follow, label, attack,
}: {
  s: number; kind: SkillGlyph; tint: string; follow?: string; label: string; attack: TouchControls['attack'];
}) {
  const timer = useRef(0);
  const stop = () => {
    window.clearInterval(timer.current);
    timer.current = 0;
  };
  useEffect(() => stop, []);
  return (
    <button
      type="button"
      tabIndex={-1}
      className="th-btn th-attack"
      data-testid="touch-attack"
      data-ready="true"
      data-follow={!!follow}
      aria-label={label}
      style={spot('attack', s)}
      onPointerDown={(e) => {
        hold(e);
        stop();
        attack(true);
        timer.current = window.setInterval(() => attack(false), 120);
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        stop();
      }}
      onPointerCancel={(e) => {
        e.stopPropagation();
        stop();
      }}
      onLostPointerCapture={stop}
    >
      <SkillIcon kind={kind} tint={tint} />
      {follow && <span className="th-tag">{follow}</span>}
    </button>
  );
});

export interface TouchExtra {
  id: string;
  label: string;
  /** Picture, or a short word when there is none. */
  art: ReactNode;
  cd?: number;
  max?: number;
  glow?: boolean;
  dim?: boolean;
  /** 0..1: how far it is charged. */
  fill?: number;
  tint?: string;
  onPress: () => void;
}

export interface TouchHudProps {
  en: boolean;
  w: number;
  h: number;
  /** Buttons are out of the way (ultimate film, shop, waiting to respawn) but the joystick stays under the thumb. */
  quiet: boolean;
  controls: TouchControls;
  hero: { id: CharacterId; formId: string; gear5: boolean; tint: string; blade: SkillGlyph };
  skills: SkillState[];
  glyphs: Record<SkillSlot, SkillGlyph>;
  /** Painted pictures of the moves; the glyph is shown where one is missing. */
  arts: Record<SkillSlot, string | undefined>;
  names: Record<SkillSlot, string>;
  follow?: string;
  /** Left out where the panels at the top already show them. */
  vitals?: { hp: number; maxHp: number; shield: number; rage: number; energy: number; level: number; xp: number };
  /** The 5v5 has a summoner spell; the other modes have dash and guard in its place. */
  spell?: {
    id: MobaSummonerSpellId; name: string; tint: string; cd: number; max: number;
    art: ComponentType<{ spellId: MobaSummonerSpellId; className?: string }>;
    onPress?: () => void;
    onHold: () => void;
  };
  extras: TouchExtra[];
  children?: ReactNode;
}

const HINT_KEY = 'gld_touch_hint_v1';

/** Shown for a few seconds in the first match on a touch screen, and whenever the phone is held upright. */
function Hint({ en, upright }: { en: boolean; upright: boolean }) {
  const [first] = useState(() => {
    try {
      return !window.localStorage.getItem(HINT_KEY);
    } catch {
      return false;
    }
  });
  const [show, setShow] = useState(true);
  useEffect(() => {
    try {
      window.localStorage.setItem(HINT_KEY, '1');
    } catch {
      // Private mode: the hint simply comes back next time.
    }
    const timer = window.setTimeout(() => setShow(false), 9000);
    return () => window.clearTimeout(timer);
  }, []);
  if (!show || (!first && !upright)) return null;
  return (
    <div className="th-hint" data-testid="touch-hint">
      {first && <p>{en ? 'Drag on the left to move' : 'Kéo bên trái để di chuyển'}</p>}
      {first && <p>{en ? 'Hold the big button to keep attacking' : 'Giữ nút lớn để đánh liên tục'}</p>}
      {first && <p>{en ? 'Skill button: tap to cast, hold and drag to aim' : 'Nút chiêu: chạm để tung, giữ rồi kéo để ngắm'}</p>}
      {upright && <p>{en ? 'Turn the phone sideways to see more' : 'Xoay ngang điện thoại để nhìn rộng hơn'}</p>}
    </div>
  );
}

const pct = (v: number, max: number) => Math.max(0, Math.min(100, (v / Math.max(1, max)) * 100));

/** Joystick on the left, attack and skills around the right thumb, vitals between them. */
export function TouchHud(p: TouchHudProps) {
  const { en, controls, hero, vitals } = p;
  const upright = p.h > p.w;
  const [pad] = useState(readPad);
  const fit = upright ? p.w / 478 : Math.min(p.w / 844, p.h / 390);
  const limit = upright ? p.w / 445 : Math.min(p.w / 660, p.h / 321);
  const s = Math.min(limit, Math.max(0.7, Math.min(1.35, fit * pad.size / 100)));
  const [aiming, setAiming] = useState(false);
  const press = useRef<{ timer: number; done: boolean } | null>(null);

  useEffect(() => {
    controls.use(true);
    return () => controls.use(false);
  }, [controls]);

  const [generation, reset] = useState(0);
  useEffect(() => {
    const release = () => {
      if (press.current) window.clearTimeout(press.current.timer);
      press.current = null;
      controls.move(0, 0);
      controls.heavy(false);
      controls.guard(false);
    };
    const interrupt = () => {
      release();
      setAiming(false);
      reset(n => n + 1);
    };
    window.addEventListener('blur', interrupt);
    document.addEventListener('visibilitychange', interrupt);
    return () => {
      window.removeEventListener('blur', interrupt);
      document.removeEventListener('visibilitychange', interrupt);
      release();
    };
  }, [controls]);

  const total = Math.max(1, (vitals?.maxHp ?? 0) + (vitals?.shield ?? 0));
  const spell = p.spell;
  return (
    <>
    {/* Below the map, the chat and the menus: a tap on those is not a step. */}
    <div className="th-move" data-upright={upright}>
      {!p.quiet && <Stick key={generation} s={s} move={controls.move} />}
    </div>
    <div className="th" data-testid="touch-hud" data-quiet={p.quiet} data-upright={upright} data-aiming={aiming}>
      <div className="th-mid" style={upright ? { bottom: 262 * s, width: Math.min(p.w - 20, 380) } : { left: 176 * s, right: 326 * s }}>
        <Hint en={en} upright={upright} />
        {p.children}
        {p.extras.length > 0 && (
          <div className="th-extras">
            {p.extras.map((x) => (
              <button
                key={x.id}
                type="button"
                tabIndex={-1}
                className="th-extra"
                data-testid={`touch-${x.id}`}
                data-glow={!!x.glow}
                data-dim={!!x.dim}
                aria-label={x.label}
                title={x.label}
                style={{ width: 40 * s, height: 40 * s, ['--t' as string]: x.tint, ['--f' as string]: x.fill === undefined ? undefined : x.fill * 360 + 'deg' }}
                onPointerDown={(e) => {
                  hold(e);
                  x.onPress();
                }}
                onPointerUp={(e) => e.stopPropagation()}
              >
                <span className="th-extra-art">{x.art}</span>
                <Sweep cd={x.cd ?? 0} max={x.max ?? 1} />
              </button>
            ))}
          </div>
        )}
        {vitals && (
          <div className="th-bar">
            <span className="th-level" style={{ ['--x' as string]: vitals.xp * 360 + 'deg' }}>
              <b>{vitals.level}</b>
            </span>
            <div className="th-lines">
              <div className="th-hp" data-low={vitals.hp / Math.max(1, vitals.maxHp) < 0.3}>
                <i style={{ width: pct(vitals.hp, total) + '%' }} />
                <i className="th-shield" style={{ width: pct(vitals.shield, total) + '%' }} />
                <span>{Math.max(0, Math.round(vitals.hp))} / {Math.round(vitals.maxHp)}</span>
              </div>
              <div className="th-rage">
                <i style={{ width: pct(vitals.rage, 300) + '%' }} />
                <span>{en ? 'RAGE' : 'NỘ'} {Math.round(vitals.rage)}</span>
              </div>
              <div className="th-energy">
                <i style={{ width: pct(vitals.energy, 100) + '%' }} />
              </div>
            </div>
          </div>
        )}
      </div>

      <div key={generation} className="th-right" style={{opacity: p.quiet ? 0 : pad.opacity / 100}}>
        {p.skills.map((st) =>
          st.slot === 'O_ult' ? (
            <Ultimate key="O_ult" s={s} st={st} id={hero.id} formId={hero.formId} gear5={hero.gear5} art={p.arts.O_ult} en={en} label={p.names.O_ult} controls={controls} onAim={setAiming} />
          ) : (
            <Skill key={st.slot} slot={st.slot} s={s} st={st} kind={p.glyphs[st.slot]} art={p.arts[st.slot]} tint={hero.tint} label={p.names[st.slot]} onPress={controls.skill} />
          )
        )}
        <Attack s={s} kind={hero.blade} tint={p.follow ? '#facc15' : '#ea7a16'} follow={p.follow} label={en ? 'Attack' : 'Đánh thường'} attack={controls.attack} />
        <button
          type="button"
          tabIndex={-1}
          className="th-btn th-heavy"
          data-testid="touch-heavy"
          onLostPointerCapture={e => { if (e.currentTarget.dataset.held) { delete e.currentTarget.dataset.held; controls.heavy(false); } }}
          data-ready="true"
          aria-label={en ? 'Guard break, hold to charge' : 'Phá giáp, giữ để tích lực'}
          style={spot('heavy', s)}
          onPointerDown={(e) => {
            hold(e);
            e.currentTarget.dataset.held = 'true';
            controls.heavy(true);
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            delete e.currentTarget.dataset.held;
            controls.heavy(false);
          }}
          onPointerCancel={(e) => {
            e.stopPropagation();
            delete e.currentTarget.dataset.held;
            controls.heavy(false);
          }}
        >
          <SkillIcon kind="breaker" tint="#e11d48" />
        </button>
        <button
          type="button"
          tabIndex={-1}
          className="th-btn th-jump"
          data-testid="touch-jump"
          data-ready="true"
          aria-label={en ? 'Jump' : 'Nhảy'}
          style={spot('jump', s)}
          onPointerDown={(e) => {
            hold(e);
            controls.jump();
          }}
          onPointerUp={(e) => e.stopPropagation()}
        >
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <path d="M32 8l20 20H40v14H24V28H12z" />
            <path d="M14 50h36v6H14z" opacity=".6" />
          </svg>
        </button>
        {spell ? (
          <button
            type="button"
            tabIndex={-1}
            className="th-btn th-spell"
            data-testid="touch-summoner"
            data-ready={spell.cd <= 0.05}
            aria-label={spell.name}
            title={en ? `${spell.name} · hold to change` : `${spell.name} · giữ để đổi phép`}
            style={{ ...spot('summoner', s), ['--t' as string]: spell.tint }}
            onPointerDown={(e) => {
              hold(e);
              const now = { done: false, timer: 0 };
              now.timer = window.setTimeout(() => {
                now.done = true;
                spell.onHold();
              }, 480);
              press.current = now;
            }}
            onPointerUp={(e) => {
              e.stopPropagation();
              const now = press.current;
              press.current = null;
              if (!now) return;
              window.clearTimeout(now.timer);
              if (!now.done) spell.onPress?.();
            }}
            onPointerCancel={() => {
              if (press.current) window.clearTimeout(press.current.timer);
              press.current = null;
            }}
          >
            <spell.art spellId={spell.id} className="th-spell-art" />
            <Sweep cd={spell.cd} max={spell.max} />
          </button>
        ) : (
          <>
            <button
              type="button"
              tabIndex={-1}
              className="th-btn th-dash"
              data-testid="touch-dash"
              data-ready="true"
              aria-label={en ? 'Dash' : 'Lướt'}
              style={spot('summoner', s)}
              onPointerDown={(e) => {
                hold(e);
                controls.dash();
              }}
              onPointerUp={(e) => e.stopPropagation()}
            >
              <SkillIcon kind="dash" tint="#0ea5e9" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              className="th-btn th-guard"
              data-testid="touch-guard"
              data-ready="true"
              aria-label={en ? 'Guard, hold' : 'Đỡ, giữ nút'}
              style={spot('guard', s)}
              onPointerDown={(e) => {
                hold(e);
                controls.guard(true);
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                controls.guard(false);
              }}
              onPointerCancel={(e) => {
                e.stopPropagation();
                controls.guard(false);
              }}
              onLostPointerCapture={() => controls.guard(false)}
            >
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <path d="M32 7l21 7v15c0 14-9 23-21 28-12-5-21-14-21-28V14z" />
                <path d="M32 14v36c-9-4-15-11-15-21V19z" opacity=".35" fill="#0b1326" />
              </svg>
            </button>
          </>
        )}
      </div>
    </div>
    </>
  );
}
