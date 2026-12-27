import { memo } from 'react';
import { Settings } from 'lucide-react';
import './rift-frame.css';

export function TowerSigil({broken = false}: {broken?: boolean}) {
  return <svg viewBox="0 0 40 44" width="1em" height="1.1em" fill="currentColor" aria-hidden>
    <path d="M3 4h7v6h5V2h10v8h5V4h7v11l-5 5H8l-5-5ZM10 22h20l3 14H23v-7a3 3 0 0 0-6 0v7H7ZM4 38h32l2 4H2Z"/>
    <path fill="#fff" opacity=".72" d="M3 13h34v2H3ZM11 23h4l-3 12H9Z"/>
    {broken && <path stroke="#071327" strokeWidth="2" fill="#fff3cb" d="M27 0L12 24h8L9 44l20-25h-9Z"/>}
  </svg>;
}

function ScoreSide({red, kills, towers, en, mine}: {red:boolean; kills:number; towers:number; en:boolean; mine:boolean}) {
  const team = red ? 'red' : 'blue';
  const name = red ? (en?'Red':'Đỏ') : (en?'Blue':'Xanh');
  return <div className={'rf-side rf-'+team} aria-label={name}>
    <svg className="rf-rail" viewBox="0 0 164 52" aria-hidden>
      <path d="M2 5L158 5V47L39 42L17 29L26 29Z" fill="#051124" stroke="#ae8145" strokeWidth="2"/>
      <path d="M7 7H160V41L41 38L27 31H36Z" fill="currentColor" opacity=".19"/>
      <path d="M2 4L154 4 154 6 12 6 32 24Z" fill="#ffedb9"/>
      <path d="M10 10H154L154 13H32L33 19Z" fill="currentColor" opacity=".58"/>
      <path d="M17 29L44 35 153 38V42L42 39Z" fill="currentColor"/>
      <path d="M31 43L138 45 149 49 54 46Z" fill="#f7c873"/>
      <path d="M22 14L37 17 46 31 33 26ZM42 17L49 18 54 29 49 27Z" fill="currentColor"/>
      <path d="M91 15L97 33" stroke="#fff" opacity=".27"/>
    </svg>
    <span className="rf-count" title={en?'Standing towers':'Trụ còn lại'}><TowerSigil/><b key={towers}>{towers}</b></span>
    <strong style={kills>=100?{fontSize:18}:undefined} key={kills} data-testid={'moba-rift-'+team+'-kills'}>{kills}</strong>
    {mine && <em className="rf-mine" data-testid="moba-own-side">▲ {en?'YOUR TEAM':'ĐỘI BẠN'}</em>}
  </div>;
}

export const RiftScore = memo(function RiftScore({scale, clock, theme, en, blue, red, blueTowers, redTowers, own, settings}: {
  scale:number; clock:string; theme:string; en:boolean; blue:number; red:number;
  /** The player's side: 1 blue (left), 2 red (right). */
  own:1|2;
  blueTowers:number; redTowers:number; settings?:()=>void;
}) {
  const label = en ? '5v5 Camera & Match Settings' : 'Cài đặt camera và trận 5v5';
  return <div className="rf-score" data-testid="moba-rift-topbar" style={{transform:`translateX(-50%) scale(${scale})`}}>
    <ScoreSide kills={blue} towers={blueTowers} en={en} red={false} mine={own===1}/>
    <div className="rf-dial">
      <div data-testid="moba-topbar-map-theme-pill">{theme}</div>
      <strong style={clock.length>5?{fontSize:17}:undefined} data-testid="round-timer">{clock}</strong>
      <span data-testid="unlimited-time-badge" title={en?'Unlimited':'Không giới hạn'}>∞</span>
    </div>
    <ScoreSide kills={red} towers={redTowers} en={en} red mine={own===2}/>
    {settings && <button type="button" data-testid="moba-topbar-settings-btn" className="rf-settings" aria-label={label} title={label}
      onClick={e=>{e.currentTarget.blur();settings();}}><Settings size={16}/></button>}
  </div>;
});
