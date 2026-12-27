import { PlayerTag } from './TeamChat';
import { memo, type CSSProperties, type ReactNode } from 'react';
import { Crown, Swords, Waves, Shield } from 'lucide-react';
import type { MobaEventNetPayload as Event } from '../../shared/protocol';
import { bossName } from '../../shared/bossGrowth';
import { CharacterPortrait } from './FighterEmblem';
import { TowerSigil } from './RiftScore';
import { useGameSettings } from '../game/GameSettings';
import { getHeroAnnounce, killTier, pickHeroLine, tierHeadline, type HeroMotif } from './heroAnnounce';

const gold = '#ffcf70', blue = '#50dcff', red = '#ff627e';
const teamColor = (team:number) => team === 1 ? blue : team === 2 ? red : gold;
const opposing = (team:number) => team === 1 ? 2 : team === 2 ? 1 : 0;

export function describeObjective(ev:Event, en:boolean) {
  const team = ev.team === 1 ? (en?'Blue team':'Đội xanh') : ev.team === 2 ? (en?'Red team':'Đội đỏ') : '';
  const actor = ev.actorName || team;
  if (ev.kind === 'tower_destroyed') {
    // The event team earned the reward. Its opponent owned the structure.
    const owner = opposing(ev.team);
    const side = owner === 1 ? (en?'Blue':'xanh') : owner === 2 ? (en?'Red':'đỏ') : '';
    const [tier,lane] = (ev.detailKey || '').split('_');
    const nexus = tier === 'nexus';
    const name = nexus ? (en?'nexus':'Nhà chính') : (en?'tower':'Trụ');
    const headline = en ? `${side} ${name} destroyed` : `${name} ${side} bị phá hủy`;
    const path = lane === 'top' ? (en?'Top':'Đường trên') : lane === 'mid' ? (en?'Mid':'Đường giữa') :
      lane === 'bot' ? (en?'Bottom':'Đường dưới') : '';
    const rank = tier === 'inner' ? (en?'Inner':'Trụ trong') : tier === 'outer' ? (en?'Outer':'Trụ ngoài') : tier === 'base' ? (en?'Base tower':'Trụ nhà') : '';
    return {headline, subline:[rank,path,actor].filter(Boolean).join(' · '), color:teamColor(owner)};
  }
  const last = ev.detailKey === 'final_16min';
  if (ev.kind === 'boss_evolved') return last ? {
    headline:en?`${bossName('kraken',3,en)} awakens`:`${bossName('kraken',3,en)} thức tỉnh`,
    subline:en?'The dragon has left · one last Kraken':'Rồng đã rời vùng nước · chỉ còn một Kraken', color:'#ff8a4a'
  } : {
    headline:en?'Sea monsters evolved':'Thủy quái tiến hóa',
    subline:`${bossName('kraken',2,en)} · ${bossName('sea_king',2,en)}`, color:gold
  };
  if (ev.kind === 'kraken_vanguard_spawn' && last) return {
    headline:en?'Kraken legion':'Quân đoàn Kraken',
    subline:actor + (en?' · every minion turns into a Kraken':' · toàn bộ lính hóa Kraken'), color:'#ff8a4a'
  };
  if (ev.kind === 'kraken_vanguard_spawn') return {
    headline:en?'Vanguard deployed':'Tiên phong xuất kích',
    subline:actor + (ev.monsterEvolved || ev.detailKey === 'evolved_10min' ? (en?' · All lanes':' · Cả 3 đường') : (en?' · Mid':' · Đường giữa')), color:'#ae99ff'
  };
  const kraken = ev.detailKey === 'kraken';
  const beast = ev.monsterStage ? bossName(kraken?'kraken':'sea_king',ev.monsterStage,en) : kraken ? 'Kraken' : en?'Sea King':'Vua Thủy Quái';
  return {
    headline:en?`${beast} slain`:`Hạ ${beast}`,
    subline:[actor,team].filter((v,i,a)=>v && a.indexOf(v)===i).join(' · '),
    color:ev.monsterStage===3?'#ff8a4a':kraken?'#da94ff':'#5af4d2'
  };
}

function Sigil({ev}:{ev:Event}) {
  if (ev.kind === 'tower_destroyed') return ev.detailKey === 'nexus' ? <Crown size={35}/> : <TowerSigil broken/>;
  if (ev.kind === 'boss_evolved') return <Crown size={36}/>;
  if (ev.kind === 'kraken_vanguard_spawn') return <Waves size={36}/>;
  if (ev.kind !== 'monster_slain') return <Shield size={32}/>;
  return <svg width="42" height="42" viewBox="0 0 48 48" fill="currentColor" aria-hidden>
    {ev.detailKey === 'kraken' ? <>
      <path fillRule="evenodd" d="M24 3Q5 5 12 23L17 30H31L36 23Q43 5 24 3ZM15 17L22 20Q18 25 15 17ZM33 17L26 20Q30 25 33 17Z"/>
      <path stroke="currentColor" strokeWidth="4" strokeLinecap="round" fill="none" d="M15 27Q0 23 6 39M20 28Q10 34 16 43M28 28Q38 34 32 43M33 27Q48 23 42 39"/>
    </> : <path fillRule="evenodd" d="M4 38Q31 43 29 29Q28 23 15 26L5 20L16 10L9 2L32 9L42 5L38 15Q54 46 15 45ZM16 16L25 14L21 19Z"/>}
  </svg>;
}

function Medal({ev, target, color}:{ev:Event; target:boolean; color:string}) {
  const kill = ev.kind === 'hero_kill';
  const id = target ? (kill ? ev.targetFighterId : undefined) : ev.actorFighterId;
  return <div className="rf-medal" style={{'--ring':color} as CSSProperties}>
    {id ? <CharacterPortrait id={id} alt={(target?ev.targetName:ev.actorName)||''}
      className={'h-14 w-14 rounded-full '+(target?'rf-fallen':'')}/> :
      <span className="rf-sigil">{target ? <Sigil ev={ev}/> : <Swords size={32}/>}</span>}
    {target && kill && <i className="rf-cut"/>}
  </div>;
}

const st = {fill:'none', stroke:'currentColor', strokeLinecap:'round', strokeLinejoin:'round'} as const;

/** One emblem per hero motif, drawn in a 100×100 box (fill/stroke = currentColor). */
export function MotifGlyph({motif, className}:{motif:HeroMotif; className?:string}) {
  let g: ReactNode = null;
  switch (motif) {
    case 'rubber': g = <><ellipse cx="50" cy="66" rx="47" ry="14"/><path d="M24 64Q25 30 50 27Q75 30 76 64Z"/><path {...st} strokeWidth="7" stroke="var(--ha,#ffd34d)" d="M26 55Q50 62 74 55"/></>; break;
    case 'drum': g = <><circle cx="50" cy="50" r="22"/><path {...st} strokeWidth="6" d="M50 6V18M50 82V94M6 50H18M82 50H94M19 19L27 27M73 73L81 81M81 19L73 27M27 73L19 81"/><path fill="var(--hp,#fff)" d="M38 46Q50 34 62 46Q50 40 38 46ZM38 58Q50 70 62 58Z"/></>; break;
    case 'blades': g = <>{[0,1,2].map(i=><path key={i} transform={`translate(${i*12-12} ${i*6-6})`} d="M6 84L86 12L92 16L14 90Z"/>)}</>; break;
    case 'kick': g = <><path d="M30 94C10 84 12 60 26 46C26 58 34 62 36 58C30 40 44 20 58 8C56 28 72 38 74 56C78 48 78 42 76 36C92 54 86 90 46 96Z"/><path {...st} strokeWidth="5" d="M4 30H30M8 44H24M2 58H18"/></>; break;
    case 'storm': g = <><path d="M20 52A15 15 0 0 1 36 30A21 21 0 0 1 74 32A15 15 0 0 1 80 60H24A12 12 0 0 1 20 52Z"/><path fill="var(--ha,#8fd8ff)" d="M54 58L40 80H52L44 98L70 70H57L66 58Z"/></>; break;
    case 'thunder': g = <><path d="M60 2L20 56H46L32 98L82 38H54L72 2Z"/>{[[14,24],[86,70],[16,80],[84,18]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r="8" fill="none" stroke="currentColor" strokeWidth="4"/>)}</>; break;
    case 'sniper': case 'mask': g = <><circle {...st} strokeWidth="6" cx="50" cy="50" r="34"/><circle cx="50" cy="50" r="7"/><path {...st} strokeWidth="6" d="M50 2V30M50 70V98M2 50H30M70 50H98"/>{motif==='mask' && <path d="M24 40Q50 28 76 40L72 52Q50 44 28 52Z" fill="var(--ha,#fff3c1)"/>}</>; break;
    case 'antler': g = <><path {...st} strokeWidth="6" d="M34 60C22 44 18 30 22 12M22 30L8 24M26 46L12 46M66 60C78 44 82 30 78 12M78 30L92 24M74 46L88 46"/><path d="M42 50H58V64H72V80H58V94H42V80H28V64H42Z" fill="var(--ha,#fff)"/></>; break;
    case 'flower': g = <>{[0,72,144,216,288].map(a=><ellipse key={a} cx="50" cy="26" rx="13" ry="22" transform={`rotate(${a} 50 50)`}/>)}<circle cx="50" cy="50" r="10" fill="var(--ha,#ffd)"/></>; break;
    case 'cyborg': g = <><g>{[0,45,90,135].map(a=><rect key={a} x="43" y="4" width="14" height="92" rx="3" transform={`rotate(${a} 50 50)`}/>)}</g><circle cx="50" cy="50" r="32"/><path fill="var(--ha,#ffe24d)" d="M50 28L56 44H72L59 54L64 70L50 60L36 70L41 54L28 44H44Z"/></>; break;
    case 'music': g = <path d="M34 76A11 8 0 1 1 31 69V22L76 10V62A11 8 0 1 1 73 55V26L37 35V76Z"/>; break;
    case 'love': g = <path d="M50 90C10 62 4 36 18 23C31 12 45 18 50 31C55 18 69 12 82 23C96 36 90 62 50 90Z"/>; break;
    case 'water': g = <>{[30,52,74].map((y,i)=><path key={y} {...st} strokeWidth="7" d={`M4 ${y}Q17 ${y-14} 30 ${y}T56 ${y}T82 ${y}T${96+i} ${y}`}/>)}</>; break;
    case 'smoke': g = <><path {...st} strokeWidth="7" d="M14 78C2 58 22 44 36 54C48 64 34 76 28 66M44 40C36 20 58 8 70 20C82 32 66 44 60 34M62 84C60 64 84 58 90 72"/></>; break;
    case 'room': g = <><circle {...st} strokeWidth="5" strokeDasharray="10 6" cx="50" cy="50" r="44"/><path {...st} strokeWidth="3" d="M50 8V92M8 50H92M20 22L80 78M80 22L20 78"/><circle cx="50" cy="50" r="10"/></>; break;
    case 'phoenix': g = <><path d="M50 62C34 30 14 34 2 18C10 46 24 62 44 72Z"/><path d="M50 62C66 30 86 34 98 18C90 46 76 62 56 72Z"/><path fill="var(--ha,#ffe27a)" d="M44 70L50 98L56 70L50 56Z"/><circle cx="50" cy="48" r="8"/></>; break;
    case 'strings': g = <><path {...st} strokeWidth="2.6" d="M50 4L4 96M50 4L22 96M50 4L40 96M50 4L60 96M50 4L78 96M50 4L96 96M12 60Q50 70 88 60M22 34Q50 42 78 34"/></>; break;
    case 'venom': g = <><path d="M50 8C40 32 26 46 26 62A24 24 0 0 0 74 62C74 46 60 32 50 8Z"/><path d="M80 14C76 24 72 28 72 34A8 8 0 0 0 88 34C88 28 84 24 80 14Z" fill="var(--ha,#b6ff5c)"/></>; break;
    case 'flame': g = <path d="M50 97C18 92 12 62 28 44C28 58 36 62 38 60C32 40 46 18 60 4C58 24 74 36 76 54C80 46 80 40 78 34C96 52 90 92 50 97Z"/>; break;
    case 'light': g = <path d="M50 0L56 38L92 14L64 46L100 50L64 54L92 86L56 62L50 100L44 62L8 86L36 54L0 50L36 46L8 14L44 38Z"/>; break;
    case 'magma': g = <><path d="M6 86Q14 52 32 62Q36 28 56 44Q66 16 82 50Q96 58 94 86Z"/><circle cx="30" cy="30" r="6"/><circle cx="74" cy="22" r="5"/></>; break;
    case 'ice': g = <path {...st} strokeWidth="6" d="M50 4V96M10 27L90 73M10 73L90 27M50 18L40 8M50 18L60 8M50 82L40 92M50 82L60 92M18 32L6 34M82 68L94 66M18 68L6 66M82 32L94 34"/>; break;
    case 'mochi': g = <><circle {...st} strokeWidth="16" cx="50" cy="50" r="30"/><path {...st} strokeWidth="5" stroke="var(--ha,#fff)" d="M30 26Q50 14 70 26"/></>; break;
    case 'gravity': g = <><circle cx="64" cy="36" r="20"/><path {...st} strokeWidth="5" d="M48 52L10 90M40 44L14 70M56 60L30 86"/><path {...st} strokeWidth="3" d="M4 70Q50 100 96 70"/></>; break;
    case 'dragon': g = <>{[0,1,2].map(r=>[0,1,2,3].map(c=><path key={r*4+c} transform={`translate(${c*24+(r%2)*12-6} ${r*22+10})`} d="M2 22Q14 -2 26 22Q14 12 2 22Z"/>))}</>; break;
    case 'soul': g = <><path d="M50 94C22 94 16 66 32 50C30 62 40 64 40 56C40 38 58 32 54 8C72 28 84 50 76 72C72 86 62 94 50 94Z"/><circle cx="42" cy="68" r="5" fill="var(--hp,#000)"/><circle cx="58" cy="68" r="5" fill="var(--hp,#000)"/></>; break;
    case 'claw': g = <>{[0,1,2].map(i=><path key={i} transform={`translate(${i*20-20} 0)`} d="M40 6C64 30 66 64 52 96C58 64 54 34 34 10Z"/>)}</>; break;
    case 'rune': g = <><path {...st} strokeWidth="8" d="M50 4V96M50 22L26 44M50 22L74 44M50 58L28 82M50 58L72 82"/></>; break;
    case 'halo': g = <><circle {...st} strokeWidth="8" cx="50" cy="50" r="30"/><path {...st} strokeWidth="4" d="M50 2V12M50 88V98M2 50H12M88 50H98M16 16L23 23M77 77L84 84M84 16L77 23M23 77L16 84"/><circle cx="50" cy="50" r="12"/></>; break;
    case 'haki': g = <path d="M50 2L57 30L80 8L70 36L98 30L74 50L98 70L70 64L80 92L57 70L50 98L43 70L20 92L30 64L2 70L26 50L2 30L30 36L20 8L43 30Z"/>; break;
    case 'fist': g = <><rect x="22" y="30" width="52" height="46" rx="12"/><path {...st} strokeWidth="4" stroke="var(--hp,#000)" d="M36 30V48M50 30V48M64 30V48"/><path {...st} strokeWidth="5" d="M84 34L98 28M86 52H100M84 70L98 76"/></>; break;
    case 'quake': g = <><circle {...st} strokeWidth="5" cx="50" cy="50" r="30"/><path {...st} strokeWidth="4" d="M50 20L44 38L58 48L46 62L52 80M20 50L36 46M80 50L62 54M4 50H16M84 50H96"/></>; break;
    case 'dark': g = <><circle {...st} strokeWidth="6" strokeDasharray="56 20" cx="50" cy="50" r="42"/><circle {...st} strokeWidth="6" strokeDasharray="34 14" cx="50" cy="50" r="27"/><circle cx="50" cy="50" r="12"/></>; break;
    case 'king': g = <><path d="M8 78L16 28L36 54L50 16L64 54L84 28L92 78Z"/><rect x="8" y="82" width="84" height="10" rx="3"/><circle cx="50" cy="62" r="6" fill="var(--hp,#000)"/></>; break;
  }
  return <svg className={className} viewBox="0 0 100 100" fill="currentColor" aria-hidden>{g}</svg>;
}

interface Props {
  events:Event[]; localUid:string; localTeam:1|2; isEn:boolean; top:number; scale:number;
  killHeadline:(ev:Event,en:boolean)=>string;
  /** Override for the graphics.screenFlashes setting (false = calm banners). */
  screenFlashes?:boolean;
  /** Set false to fall back to the neutral gold skin. */
  heroSkins?:boolean;
}

export const MobaAnnouncer = memo(function MobaAnnouncer({events,localUid,localTeam,isEn,top,scale,killHeadline,screenFlashes,heroSkins=true}:Props) {
  const settings = useGameSettings();
  const ev = events[events.length-1];
  if (!ev) return null;
  const calm = !(screenFlashes ?? settings.graphics.screenFlashes ?? true);
  const older = events[events.length-2];
  const kill = ev.kind === 'hero_kill';
  const personal = ev.actorUid === localUid;
  const fallen = ev.targetUid === localUid;
  const ally = ev.team === localTeam;
  const actor = ev.actorName || (ally ? (isEn?'Ally':'Đồng đội') : (isEn?'Enemy':'Kẻ địch'));
  const target = ev.targetName || (isEn?'Hero':'Tướng');
  const multi = Math.min(5,Math.max(1,ev.multiKill || 1));
  const tier = kill ? killTier(ev) : ev.kind === 'tower_destroyed' && ev.detailKey === 'nexus' ? 4 :
    ev.kind === 'monster_slain' ? (ev.monsterStage === 3 ? 4 : ev.monsterEvolved ? 3 : 2) : ev.kind === 'tower_destroyed' ? 2 : ev.detailKey === 'final_16min' ? 3 : 1;
  const objective = kill ? null : describeObjective(ev,isEn);
  const hero = heroSkins ? getHeroAnnounce(ev.actorFighterId) : null;
  const quote = hero ? pickHeroLine(hero, ev, isEn) : '';
  const jewel = objective?.color ?? (ev.isFirstBlood ? '#ff7188' : multi>=4 ? gold :
    multi===3 ? '#d798ff' : multi===2 ? '#ff9754' : ev.isShutdown ? '#49eac0' : personal ? gold : teamColor(ev.team));
  const edge = fallen ? red : personal ? gold : ally ? blue : '#ff8193';
  const headline = objective?.headline ?? (tierHeadline(ev,isEn) ?? killHeadline(ev,isEn)).replace(/^[^\p{L}\d]+/u,'');
  const oldObjective = older && older.kind !== 'hero_kill' ? describeObjective(older,isEn) : null;
  const seed = [...ev.id].reduce((h,c)=>(h*31+c.charCodeAt(0))>>>0,7);
  const sparks = hero ? Math.min(16, 4 + tier*2 + (personal?2:0)) : tier>1 ? tier*2 : 0;
  const vars = {'--jewel':jewel, ...(hero ? {'--hp':hero.primary,'--ha':hero.accent,'--hg':hero.glow} : {})} as CSSProperties;
  const cls = ['rf-banner','rf-hero',`rf-t${tier}`, hero?'rf-skinned':'', personal?'rf-mine':'', fallen?'rf-doom':'', calm?'rf-calm':''].filter(Boolean).join(' ');
  return <>
    {kill && !calm && <div key={ev.id} className="rf-edge" aria-hidden style={{color:hero?.glow ?? edge,boxShadow:`inset 0 0 ${personal||fallen?55:22+tier*6}px ${edge}54`}}>
      {[0,1].map(i=><svg key={i} viewBox="0 0 180 500" preserveAspectRatio="none" fill="currentColor">
        {[0,1].map(flip=><g key={flip} transform={flip?'translate(0 500) scale(1 -1)':undefined}>
          <path d="M0 0H180L54 5 7 48 0 205ZM10 52L55 8 105 8 58 12Z"/>
          <path fill="#fff5c4" d="M0 0H90L39 4 4 35 0 100Z"/>
        </g>)}
        {Array.from({length:multi},(_,n)=><path key={n} transform={`translate(0 ${(n-(multi-1)/2)*26})`} d="M7 239L13 250 7 261 1 250Z" stroke="#fff1bf"/>)}
      </svg>)}
    </div>}
    <div className="rf-feed" role="status" data-testid="moba-rift-event-banners" style={{top,transform:`translateX(-50%) scale(${scale})`}}>
      <section key={ev.id} className={cls} data-motif={hero?.motif ?? 'none'} data-tier={tier} style={vars}>
        {tier>=3 && <i className="rf-burst" aria-hidden/>}
        <svg className="rf-vanes" viewBox="0 0 466 92" aria-hidden>
          {[0,1].map(i=><g key={i} transform={i?'translate(466 0) scale(-1 1)':undefined}>
            <path fill="currentColor" stroke="#ffdf92" strokeWidth="1.4" d="M48 24L2 9 36 42 11 37 42 60 24 60 55 78Z"/>
            <path fill="#fff1bd" d="M6 12L44 28 43 33ZM17 40L44 49 42 53ZM105 8L211 9 198 4ZM105 84L211 83 198 88Z"/>
          </g>)}
          <path fill="#ffe299" d="M217 8L233 0 249 8 233 16ZM217 84L233 76 249 84 233 92Z"/>
        </svg>
        <span className="rf-skin" aria-hidden>
          {hero && <MotifGlyph motif={hero.motif} className="rf-mark"/>}
          {hero && <MotifGlyph motif={hero.motif} className="rf-mark rf-mark-r"/>}
          <svg className="rf-ink" viewBox="0 0 406 72" preserveAspectRatio="none">
            <path d="M18 44C70 30 190 22 300 26C340 27 372 31 392 36L394 40C350 36 300 38 240 42C170 47 90 54 22 56Z"/>
            <path d="M330 22l14-6-4 8ZM60 62l-12 5 4-8ZM372 46l10 2-9 3Z"/>
          </svg>
          <i className="rf-sheen"/>
        </span>
        {sparks>0 && <span className="rf-sparks" aria-hidden>
          {Array.from({length:sparks},(_,n)=>{
            const r = (seed >> (n % 24)) ^ (n*2654435761);
            const ang = (n/sparks)*Math.PI*2 + (r%100)/100;
            const dist = 90 + ((r>>>3)%70) + tier*12;
            return <span key={n} style={{'--x':`${Math.round(Math.cos(ang)*dist*1.6)}px`,'--y':`${Math.round(Math.sin(ang)*dist*.42)}px`,
              '--d':`${(n%5)*45}ms`,'--s':`${.7+((r>>>5)%5)/8}`} as CSSProperties}>{hero?.spark ?? '✦'}</span>;
          })}
        </span>}
        <Medal ev={ev} target={false} color={teamColor(ev.team)}/>
        {hero && <span className="rf-crest" aria-hidden><MotifGlyph motif={hero.motif}/></span>}
        <article className="rf-label">
          <strong style={{fontSize:(headline.length>20?16:headline.length>15?19:23)+(tier>=4?1:0)}}>{headline}</strong>
          <div className="rf-caption">
            {objective ? <span>{objective.subline}</span> : <><span style={{color:teamColor(ev.team)}}><PlayerTag name={actor}/></span><Swords size={15}/><span style={{color:teamColor(opposing(ev.team))}}><PlayerTag name={target}/></span></>}
            {!kill && !!ev.goldReward && <b className="rf-reward">+{ev.goldReward} G</b>}
          </div>
          {quote && <q className="rf-quote">{quote}</q>}
        </article>
        {kill && (ev.killStreak ?? 0) >= 3 && <b className="rf-pin">{isEn?'STREAK':'CHUỖI'} {ev.killStreak}</b>}
        {kill && !!ev.goldReward && <b className="rf-pin rf-pin-r">+{ev.goldReward} G</b>}
        <Medal ev={ev} target color={objective?.color ?? teamColor(opposing(ev.team))}/>
      </section>
      {older && <div key={older.id} className="rf-previous" style={{color:oldObjective?.color ?? teamColor(older.team)}}>
        {oldObjective?.headline ?? <>
          {older.actorName && <PlayerTag name={older.actorName}/>}
          {older.actorName && older.targetName && ' ⚔ '}
          {older.targetName && <PlayerTag name={older.targetName}/>}
        </>}
      </div>}
    </div>
  </>;
});
