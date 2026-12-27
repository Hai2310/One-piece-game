"""Stereo combat sample bank. Each sound has three takes, 800 ms each."""
from pathlib import Path
import numpy as np, soundfile as sf
from scipy.signal import butter,sosfilt
from pedalboard import Pedalboard, Reverb, Compressor, HighpassFilter
sr=44100
t=np.arange(int(.8*sr))/sr
rng=np.random.default_rng(710)
bank=[]
pi=np.pi
def noise(lo,hi):
    x=sosfilt(butter(3,[lo,hi],fs=sr,btype='bandpass',output='sos'),rng.normal(size=len(t)))
    return x/x.std()
def ring(freq,decay,delay=0):
    a=np.maximum(0,t-delay)
    return np.sin(2*pi*freq*a)*np.exp(-decay*a)
def slide(low,high,rate,decay):
    return np.sin(2*pi*(low*t+(high-low)/rate*(1-np.exp(-rate*t))))*np.exp(-decay*t)
for kind in ('rubber','sword','fire_magma','lightning','ice','quake','dark_gravity','beast_claw','haki_king','martial_kick','guard','air','break'):
    for take in range(3):
        k=rng.uniform(.92,1.08)
        body=slide(53*k,202*k,43,12)
        crack=noise(870,7600)*np.exp(-87*t)
        air=noise(175,1420)*np.exp(-14*t)
        x=.69*body+.32*crack+.15*air
        if kind=='rubber':
            x+=.47*slide(133,582*k,29,18)+.27*slide(370*k,85,16,14)
        elif kind in ('sword','guard','ice','break'):
            freqs={'guard':[536,811,1361,2324],'sword':[923,1576,2410,3771],
                   'ice':[1270,1836,2895,4260],'break':[227,409,678,1210]}[kind]
            x+=.2*noise(3400,11300)*np.exp(-26*t)
            for i,f in enumerate(freqs):
                x+=.17*ring(f*k,7+i*2,.002*i)
            if kind in ('ice','break'):
                for _ in range(18):
                    x+=.12*ring(rng.choice(freqs)*rng.uniform(.75,1.35),49,rng.uniform(.01,.3))
        elif kind=='fire_magma':
            x+=.42*noise(65,488)*np.exp(-6*t)+.17*noise(2100,8300)*np.exp(-8*t)*(np.sin(100*t)**6)
        elif kind in ('lightning','haki_king'):
            for d in [0,.032,.084,.16]:
                x+=noise(700,8150)*.33*np.exp(-95*np.maximum(t-d,0))*(t>=d)
            x+=.36*slide(205,1860*k,26,17) if kind=='lightning' else .76*slide(47,101,23,6)+.18*ring(860*k,9)
        elif kind=='quake':
            x+=.58*noise(40,190)*np.exp(-5*t)+.26*noise(400,1970)*np.exp(-11*t)
        elif kind=='dark_gravity':
            x+=.66*slide(42,350*k,13,6)+.23*slide(501,36,9,8)
        elif kind=='beast_claw':
            for d in [.015,.049,.077]:
                x+=.32*noise(550,4100)*np.exp(-60*np.maximum(0,t-d))*(t>=d)
        elif kind=='martial_kick':
            x+=.55*slide(91,441*k,69,26)+.32*noise(440,2650)*np.exp(-48*t)
        elif kind=='air':
            x=(.53*noise(144,1020)+.16*noise(1260,5300))*np.exp(-((t-.064*k)/.043)**2)
        # Keep the transient centred and spread only the reflection.
        stereo=np.stack([x+np.roll(air,delay)*.07 for delay in (331,559)])
        board=Pedalboard([HighpassFilter(cutoff_frequency_hz=34),Compressor(threshold_db=-11,ratio=3,attack_ms=7,release_ms=70),
                          Reverb(room_size=.27,damping=.73,wet_level=.065,dry_level=.9)])
        y=board(stereo,sr).T
        y*=np.minimum(1,(.8-t)*12)[:,None]
        bank.append(.83*np.tanh(1.85*y/abs(y).max()))
sf.write(Path('public/assets/audio/revel/impacts.mp3'),np.concatenate(bank),sr,bitrate_mode='VARIABLE',compression_level=.23)
