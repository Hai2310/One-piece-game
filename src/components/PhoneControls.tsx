import { useRef, useState } from 'react';
import { Gamepad2, Maximize, Minimize, X } from 'lucide-react';
import './phone.css';

export function readPad() {
  const get = (key: string, min: number, max: number) => {
    try {
      const n = Number(localStorage.getItem('gb.pad.' + key));
      if (n >= min && n <= max) return n;
    } catch { /* Private mode */ }
    return 100;
  };
  return { size: get('size', 90, 115), opacity: get('opacity', 55, 100) };
}

export function PhoneControls({ en }: { en: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pad, setPad] = useState(readPad);
  const [full, setFull] = useState(false);
  const title = en ? 'Touch controls' : 'Cảm ứng';
  function save(next: typeof pad) {
    setPad(next);
    try {
      localStorage.setItem('gb.pad.size', String(next.size));
      localStorage.setItem('gb.pad.opacity', String(next.opacity));
    } catch { /* Device storage unavailable */ }
  }
  return <>
    <button type="button" className="phone-pad" onClick={() => {
      setFull(!!document.fullscreenElement);
      ref.current?.showModal();
    }}><Gamepad2 size={17}/>{title}</button>
    <dialog className="phone-dialog" ref={ref} aria-label={title}>
      <header><strong>{title}</strong><button type="button" aria-label={en ? 'Close' : 'Đóng'} onClick={() => ref.current?.close()}><X size={18}/></button></header>
      <p>{en ? 'Move left · Attack right · Hold and drag R to aim' : 'Tay trái di chuyển · Tay phải đánh · Giữ và kéo R để ngắm'}</p>
      <div className="phone-preview" style={{ opacity: pad.opacity / 100 }}>
        <div style={{ transform: 'scale(' + pad.size / 100 + ')' }}><b>Q</b><b>E</b><b>R</b></div>
      </div>
      {(['size','opacity'] as const).map(key => <label key={key}>
        {key === 'size' ? (en ? 'Button size' : 'Cỡ nút') : (en ? 'Opacity' : 'Độ rõ')} <output>{pad[key]}%</output>
        <input type="range" min={key === 'size' ? 90 : 55} max={key === 'size' ? 115 : 100} step="5" value={pad[key]} onChange={e => save({...pad, [key]: e.target.valueAsNumber})}/>
      </label>)}
      <footer>
        <button type="button" onClick={() => save({size:100, opacity:100})}>{en ? 'Reset' : 'Mặc định'}</button>
        {document.fullscreenEnabled && <button type="button" onClick={async () => {
          ref.current?.close();
          try {
            if (document.fullscreenElement) await document.exitFullscreen();
            else {
              await document.documentElement.requestFullscreen();
              await (screen.orientation as ScreenOrientation & {lock?: (mode:string)=>Promise<void>})?.lock?.('landscape');
            }
          } catch { /* Some browsers don't support orientation lock. */ }
        }}>{full ? <Minimize size={15}/> : <Maximize size={15}/>}{full ? (en ? 'Exit' : 'Thu nhỏ') : (en ? 'Full screen' : 'Toàn màn hình')}</button>}
        <button type="button" onClick={() => ref.current?.close()}>{en ? 'Done' : 'Xong'}</button>
      </footer>
    </dialog>
  </>;
}
