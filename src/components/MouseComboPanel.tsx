import React, { useState } from 'react';
import { pay } from '../network/shopPrice';
import { Check, Coins, Gem, Play, Mouse } from 'lucide-react';
import type { FighterId } from '../../shared/economyCatalog';
import { MIXED_PAIRS, MIXED_PACKS, MIXED_SKILLS, mixedTier, HERO_CHAINS, HERO_STROKES, ROYAL_HAKI, chainTiming, MOUSE_LIMIT, MOUSE_SKILLS, mouseSequenceLabel } from '../../shared/mouseCombos';
import type { CustomSkillBinding, CustomSkillSpec } from '../../shared/customSkillsCatalog';
import { shopSkillArt } from '../game/skillArt';
import { SkillPicture, SkillTile } from './SkillIcon';

type Props = {
  hero: FighterId;
  en: boolean;
  owned: ReadonlySet<string>;
  bindings: readonly CustomSkillBinding[];
  busy: boolean;
  preview: (skill: CustomSkillSpec) => void;
  buy: (skill: CustomSkillSpec, currency: 'GOLD' | 'DIAMONDS') => void;
};

export function MouseComboPanel({ hero, en, owned, bindings, busy, preview, buy }: Props) {
  const [index, select] = useState(0);
  const skill = MOUSE_SKILLS[index];
  const route = skill.route;
  const score = HERO_CHAINS[hero];
  const tint = '#' + HERO_STROKES[hero][1].toString(16).padStart(6, '0');
  const timing = chainTiming(hero, route, skill.hits);
  const active = owned.has(skill.id);
  const overridden = bindings.some(b => b.keyCode === route.key && b.skillId !== skill.id);
  const tr = (vi: string, english: string) => en ? english : vi;
  const counts = Array.from({length: MOUSE_LIMIT}, (_, i) => i + 1);
  const btn = 'inline-flex items-center justify-center gap-1 rounded-lg px-3 py-2 text-xs font-bold disabled:opacity-50';
  return (
    <section className="rounded-2xl border border-sky-300/30 bg-[#0a1224] p-4 text-slate-100">
      <div className="flex items-center gap-2 font-black text-sm">
        <Mouse size={16} className="text-cyan-300" />
        {tr('Liên chiêu chuột', 'Mouse chains')}
        <span className="ml-auto text-cyan-200 font-mono">{MOUSE_SKILLS.filter(s => owned.has(s.id)).length}/{MOUSE_SKILLS.length}</span>
      </div>
      <p className="mt-1 text-xs text-slate-300">{tr('Chọn số lần bấm trái theo hàng, bấm phải theo cột. Mua một lần dùng ngay cho mọi tướng và dạng.', 'Rows count left clicks, columns count right clicks. Unlock once for all heroes and forms.')}</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-[minmax(205px,1fr)_1.2fr]">
        <div className="grid grid-cols-7 gap-1 items-center text-center text-[11px] font-mono">
          <span aria-hidden>↘</span>
          {counts.map(n => <span className="text-amber-300" key={n}>{en?'R':'P'}{n}</span>)}
          {counts.map(n => <React.Fragment key={n}>
            <span className="text-cyan-300">{en?'L':'T'}{n}</span>
            {counts.map(m => {
              const idx = (n - 1) * MOUSE_LIMIT + m - 1;
              const item = MOUSE_SKILLS[idx];
              const unlocked = owned.has(item.id);
              const label = mouseSequenceLabel(item.route.key, en) + ' · ' + (en ? item.nameEn : item.name);
              const art = shopSkillArt(item.id);
              return <button type="button" key={idx} aria-label={label} title={label} aria-pressed={index === idx}
                onClick={() => select(idx)}
                className={'relative flex items-center justify-center overflow-hidden rounded-md border font-bold hover:border-white ' + (art ? 'aspect-square ' : 'h-7 ') +
                  (index === idx ? 'bg-amber-300 border-amber-100 text-slate-950' + (art ? ' ring-2 ring-amber-300' : '') : unlocked ? 'bg-cyan-400/15 text-cyan-200 border-cyan-300/40' : 'bg-slate-800 text-slate-400 border-slate-700')}>
                {art && <span className={'absolute inset-0 ' + (unlocked || index === idx ? '' : 'opacity-60 grayscale-[40%]')}><SkillPicture art={art} lazy /></span>}
                <span className={art ? 'absolute bottom-0 right-0 rounded-tl bg-slate-950/85 px-1 text-[10px] leading-3 text-slate-100' : ''}>
                  {unlocked ? <Check size={art ? 11 : 14}/> : n + m}
                </span>
              </button>;
            })}
          </React.Fragment>)}
        </div>
        <div className="rounded-xl border border-white/10 p-3 flex flex-col justify-center gap-2" style={{background:'linear-gradient(135deg,' + skill.accentHex + '24, transparent)'}}>
          <div className="flex items-center gap-3">
            <SkillTile art={shopSkillArt(skill.id)} size={72} accent={skill.accentHex} />
            <div className="min-w-0 space-y-1">
              <div className="text-xs font-mono font-bold tracking-wide text-amber-200">{mouseSequenceLabel(route.key, en)}</div>
              <div className="text-[11px] tracking-wide font-semibold" style={{color:tint}}>
                {score[en ? 1 : 0]} · {Math.round(timing.interval * 1000)} ms/{tr('nhịp','hit')}
                {ROYAL_HAKI.has(hero) && <span className="text-rose-300"> ⚡ {tr('Bá Vương', 'Royal Haki')}</span>}
              </div>
              <strong className="block text-base leading-tight" style={{color:skill.accentHex}}>{en ? skill.nameEn : skill.name}</strong>
            </div>
          </div>
          <p className="text-xs leading-relaxed">{en ? skill.descriptionEn : skill.description}</p>
          <div className="text-xs text-slate-200">{skill.damage} {tr('ST','DMG')} · {skill.hits} {tr('nhịp','hits')} · {skill.range}m · {skill.cd}s · 18 {tr('NL', 'energy')}</div>
          <div className="flex gap-2 flex-wrap">
            <button type="button" onClick={() => preview(skill)} className={btn+' bg-sky-400/15 text-sky-100 hover:bg-sky-400/30'}><Play size={12}/>{tr('Xem thử','Preview')}</button>
            {active ? <span className={btn+' text-emerald-300'}><Check size={14}/>{tr('Đã mở','Unlocked')}</span> : <>
              <button type="button" disabled={busy} onClick={() => buy(skill,'GOLD')} className={btn+' bg-amber-300 text-slate-950 hover:bg-amber-200'}><Coins size={13}/>{pay(skill.goldPrice).toLocaleString('en-US')}</button>
              <button type="button" disabled={busy} onClick={() => buy(skill,'DIAMONDS')} className={btn+' bg-cyan-300 text-slate-950 hover:bg-cyan-200'}><Gem size={13}/>{pay(skill.diamondPrice).toLocaleString('en-US')}</button>
            </>}
          </div>
          {overridden && <p className="text-xs text-amber-200">{tr('Bạn đã gán chiêu riêng cho chuỗi này. Đổi phím chiêu đó để dùng liên chiêu mặc định.', 'A custom binding takes priority here. Rebind it to use the default chain.')}</p>}
        </div>
      </div>
      <p className="text-[11px] mt-3 text-slate-400">{tr('Bấm liên tiếp, mỗi nhịp cách nhau dưới 0,48 giây. Dừng lại để ra đòn kết thúc. Số trong ô là tổng số lần bấm, dấu ✓ là đã mở.', 'Keep clicks under 0.48s apart. Pause to finish. Numbers show total clicks, ✓ means unlocked.')}</p>
    </section>
  );
}

export function MixedPackShop({en, owned, busy, buy, preview}: Pick<Props,'en'|'owned'|'busy'|'buy'> & Partial<Pick<Props,'preview'>>) {
  const tier = mixedTier([...owned]);
  const [size, setSize] = useState(Math.min(6, Math.max(2, tier + 1)));
  const [family, setFamily] = useState(4);
  const pack = MIXED_PACKS[size - 2];
  const sample = MIXED_SKILLS[family * 36 + (size - 1) * 7];
  const tr = (vi:string, english:string) => en ? english : vi;
  const btn = 'rounded-lg px-3 py-2 text-xs font-bold transition-colors hover:bg-white/15 disabled:opacity-50';
  return <section className="col-span-full space-y-3 rounded-2xl border border-amber-300/30 bg-gradient-to-br from-[#182136] to-[#090e19] p-4 text-slate-100">
    <div className="flex items-center justify-between gap-2 text-sm font-bold">
      <span>{tr('Liên chiêu chuột + phím', 'Mouse + key chains')}</span>
      <span className="font-mono text-amber-200">{MIXED_PAIRS.length*tier*tier}/{MIXED_SKILLS.length}</span>
    </div>
    <div className="grid grid-cols-5 gap-1">
      {MIXED_PACKS.map(({packTier:n}) => <button key={n} type="button" aria-pressed={size===n}
        className="rounded-lg border border-white/15 bg-slate-950/60 py-2 text-sm font-black text-slate-200 aria-pressed:border-amber-200 aria-pressed:bg-amber-300 aria-pressed:text-slate-950"
        onClick={()=>setSize(n!)}>{n}×{n}{n!<=tier?' ✓':''}</button>)}
    </div>
    <div className="flex items-center gap-3">
      <SkillTile art={shopSkillArt(pack.id)} size={64} accent={pack.accentHex} />
      <p className="text-xs text-slate-200">{en?pack.descriptionEn:pack.description}</p>
    </div>
    <div className="flex flex-wrap gap-1">
      {[4,1,0,5,3,2].map(i => {
        const [side, key] = MIXED_PAIRS[i];
        return <button key={i} type="button" aria-pressed={family===i} className={btn+' bg-black/30 aria-pressed:text-cyan-200 aria-pressed:bg-cyan-400/20'}
          onClick={()=>setFamily(i)}>{side==='L' ? tr('Trái','LMB') : tr('Phải','RMB')} → {key}</button>;
      })}
    </div>
    <div className="flex flex-wrap items-center gap-2 text-xs">
      <strong style={{color:sample.accentHex}}>{mouseSequenceLabel(sample.route.key,en)} · {en?sample.nameEn:sample.name}</strong>
      {preview && <button type="button" className={btn+' text-cyan-200'} onClick={()=>preview(sample)}>{tr('Xem thử','Preview')}</button>}
      <div className="ml-auto flex gap-2">
        {tier>=size ? <span className="text-emerald-300">{tr('Đã mở','Unlocked')}</span> : size>Math.max(2,tier+1) ?
          <span className="text-amber-200">{tr('Cần mở','Requires')} {size-1}×{size-1}</span> :
          (['GOLD','DIAMONDS'] as const).map(c=><button type="button" disabled={busy} key={c} onClick={()=>buy(pack,c)}
            className={btn+' flex items-center gap-1 bg-white/10 '+(c==='GOLD'?'text-amber-200':'text-cyan-200')}>
            {c==='GOLD'?<Coins size={14}/>:<Gem size={14}/>}{pay(c==='GOLD'?pack.goldPrice:pack.diamondPrice).toLocaleString('en-US')}</button>)}
      </div>
    </div>
    <p className="text-[11px] text-slate-400">{tr('Bấm cách nhau dưới 0,48 giây. Dừng để kết chiêu. Bấm U riêng để biến hình, Q/E riêng để dùng chiêu gốc.', 'Keep taps under 0.48s apart. Pause to finish. U alone transforms, Q/E alone cast the base skills.')}</p>
  </section>
}
