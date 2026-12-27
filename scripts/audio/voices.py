"""Run with the two Kokoro ONNX v1.0 model files in KOKORO_DIR. Audio only ships to the client."""
from pathlib import Path
import os, numpy as np, soundfile as sf, onnxruntime as ort
from scipy.signal import butter,sosfilt,resample_poly
from misaki import ja
from kokoro_onnx import Kokoro
base=Path(os.environ['KOKORO_DIR'])
out=Path('public/assets/audio/tide/ja')
out.mkdir(exist_ok=True,parents=True)
opt=ort.SessionOptions()
opt.intra_op_num_threads=2
k=Kokoro.from_session(ort.InferenceSession(str(base/'kokoro-v1.0.int8.onnx'),opt),str(base/'voices-v1.0.bin'))
g=ja.JAG2P()
voices=dict(m='jm_kumo',a='jf_alpha',g='jf_gongitsune',n='jf_nezumi',t='jf_tebukuro')
directions={r.split()[0]:r.split()[1:] for r in Path(__file__).with_name('directions.txt').read_text().splitlines()}
for idx,row in enumerate(Path(__file__).with_name('calls.txt').read_text().splitlines()):
    hero,voice,ratio,*calls=row.split()
    assert len(calls)%3==0,hero
    direct=os.environ.get('DIRECTIONAL')=='1'
    keys='abcd' if direct else 'qer'
    if direct:
        calls=directions[hero]*(len(calls)//3 if len(directions[hero])==4 else 1)
    print(hero,flush=True)
    mix=.055*(idx%4)
    style=k.get_voice_style(voices[voice])*(1-mix)+k.get_voice_style(voices['a' if voice!='a' else 'g'])*mix
    cache={}
    for i,call in enumerate(calls):
        path=out/f"{hero}-{i//len(keys)}-{keys[i%len(keys)]}.mp3"
        if path.exists():continue
        ult=not direct and i%3==2
        if direct and call in cache:
            path.write_bytes(cache[call].read_bytes())
            continue
        cache[call]=path
        phones=g(call+'！')[0]
        rate=float(ratio)*(1+(.025 if i//len(keys) else 0))
        audio,sr=k.create(phones,style,speed=(1.09 if ult else 1.19)/rate,is_phonemes=True)
        audio=resample_poly(audio,100,round(100*rate))
        a=sosfilt(butter(2,88,fs=sr,btype='highpass',output='sos'),audio)
        a=np.tanh(a*1.7/(max(.01,abs(a).max())))
        delay=int(sr*.083)
        y=np.zeros(len(a)+delay*3)
        for j,level in enumerate([1,.17,.09,.04] if ult else [1,.075]):
            y[j*delay:j*delay+len(a)]+=a*level
        sf.write(path,y*(.86/max(.1,abs(y).max())),sr)
