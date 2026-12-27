"""Render character performances against local VOICEVOX Nemo 0.26 on port 50132."""
from pathlib import Path
from io import BytesIO
import requests, numpy as np, pyloudnorm as loud, soundfile as sf
from scipy.signal import resample_poly, sosfilt, butter

out=Path('public/assets/audio/revel/ja')
out.mkdir(parents=True,exist_ok=True)
session=requests.Session()
def post(route,params,q=None):
    r=session.post('http://127.0.0.1:50132/'+route,params=params,json=q,timeout=40)
    r.raise_for_status()
    return r

# Nemo speaker suffix, vocal tract scale (%), pitch shift, tempo (%), accent intensity (%)
cast={
'luffy':(7,95,-.08,121,153),'luffy_post_ts':(7,90,-.09,117,160),
'zoro':(2,96,-.03,117,123),'zoro_pre_ts':(2,101,-.01,121,131),
'sanji':(1,103,.02,119,143),'sanji_pre_ts':(1,106,.04,124,147),
'kaido':(0,81,-.07,103,137),'nami_pre_ts':(5,104,.02,122,151),
'usopp_sogeking':(1,111,.07,127,166),'chopper_pre_ts':(6,113,.04,126,163),
'robin_pre_ts':(3,99,-.01,116,115),'franky_pre_ts':(0,96,.04,119,159),
'brook_pre_ts':(2,108,.07,123,152),'chopper_monster':(6,107,.02,121,156),
'nami_storm':(5,99,.01,118,147),'usopp_snipe':(1,107,.06,121,164),
'franky_cyborg':(0,93,.02,114,158),'robin_bloom':(3,95,-.03,113,121),
'brook_soul':(2,105,.05,118,159),'jinbe_tide':(2,88,-.05,106,126),
'boa_empress':(8,94,-.02,109,134),'smoker_white':(0,92,-.04,121,112),
'law_surgeon':(1,96,-.045,119,109),'ace_flame':(2,104,.04,122,149),
'enel_god':(0,104,.04,112,154),'magellan_venom':(1,83,-.065,107,124),
'marco_phoenix':(1,101,-.01,113,131),'doflamingo_string':(2,97,.04,113,171),
'kizaru_light':(1,95,.05,102,146),'akainu_magma':(0,87,-.03,115,134),
'aokiji_frost':(2,98,-.05,108,106),'katakuri_mochi':(1,90,-.05,114,117),
'fujitora_gravity':(2,91,-.04,102,112),'bigmom_soul':(4,78,-.10,110,172),
'lucci_cp0':(0,98,-.045,124,119),'loki_elbaf':(2,84,-.035,111,156),
'sengoku_buddha':(1,87,-.03,111,137),'shanks_crimson':(0,99,-.02,114,128),
'garp_fist':(0,90,.02,117,167),'whitebeard_quake':(0,79,-.065,101,148),
'blackbeard_dark':(1,84,.01,110,178),'rayleigh_dark':(2,92,-.015,109,121),
'roger_king':(0,89,-.015,108,154)}
assert len(set(cast.values()))==len(cast)
sr=24000
meter=loud.Meter(sr,block_size=.2)
def perform(hero,call,ult):
    model,color,pitch,speed,accent=cast[hero]
    speaker=model+10000
    if ult: call=call.replace('ゴムゴムの','ゴムゴムの、')
    q=post('audio_query',dict(text=call+'！',speaker=speaker)).json()
    q.update(speedScale=speed/color*(.96 if ult else 1.04),pitchScale=pitch+(.042 if ult else .02),
             intonationScale=accent/100,prePhonemeLength=.02,postPhonemeLength=.08,pauseLengthScale=.55)
    last=q['accent_phrases'][-1]['moras']
    for i,m in enumerate(last):
        if m['pitch']:
            m['pitch']+=.13*(1-i/len(last)) if ult else .06
            if ult and i>=len(last)-2:m['vowel_length']*=1.27
    data=post('synthesis',dict(speaker=speaker),q).content
    a,rate=sf.read(BytesIO(data))
    assert rate==sr
    a=resample_poly(a,100,color)
    a=sosfilt(butter(2,73,fs=sr,btype='highpass',output='sos'),a)
    nz=np.flatnonzero(abs(a)>.006*abs(a).max())
    a=a[max(0,nz[0]-240):nz[-1]+960]
    a=np.tanh(2*a/abs(a).max())
    delay=int(sr*(.091 if 'brook' in hero else .062))
    y=np.zeros(len(a)+delay*3)
    for j,v in enumerate([1,.19,.095,.05] if ult else [1,.066]):
        y[j*delay:j*delay+len(a)]+=v*a
    y*=10**((-15.5-meter.integrated_loudness(y))/20)
    return .92*np.tanh(y/.92)
def lines(name):
    return {k:v for k,*v in (row.split() for row in Path(__file__).with_name(name+'.txt').read_text().splitlines())}
direct=lines('directions')
for hero,(_,__,*moves) in lines('calls').items():
    print(hero,flush=True)
    cache={}
    for form in range(len(moves)//3):
        dirs=direct[hero]
        if len(dirs)>4:dirs=dirs[4*form:4*form+4]
        for key,call in zip('qerabcd',moves[3*form:3*form+3]+dirs,strict=True):
            f=out/f'{hero}-{form}-{key}.mp3'
            if f.exists():continue
            tag=(call,key=='r')
            if tag not in cache:cache[tag]=perform(hero,*tag)
            sf.write(f,cache[tag],sr)
