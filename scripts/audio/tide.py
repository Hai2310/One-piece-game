"""Original 6/8 score and impact samples. Requires FluidSynth, FluidR3 GM, ffmpeg, numpy, mido, scipy and soundfile."""
from pathlib import Path
import os, subprocess as sp, tempfile
import mido as m, numpy as np, soundfile as sf
from scipy.signal import butter,sosfilt
dest=Path('public/assets/audio/tide')
dest.mkdir(exist_ok=True,parents=True)
work=tempfile.TemporaryDirectory()
scratch=Path(work.name)
def run(*args): sp.run(args,check=True,stdout=sp.DEVNULL)
def score(name,bpm,key,lead,answer,variant):
    print(name,flush=True)
    midi=m.MidiFile(ticks_per_beat=480)
    tr=m.MidiTrack(); midi.tracks.append(tr)
    tr.append(m.MetaMessage('set_tempo',tempo=m.bpm2tempo(bpm)))
    notes=[]
    soft=name=='harbor'
    for ch,pr in enumerate([lead,answer,48,42,45,46,60,32,47,0,116,40,49]):
        if ch!=9:tr.append(m.Message('program_change',channel=ch,program=pr))
        tr.append(m.Message('control_change',channel=ch,control=10,value=[54,84,38,77,95,27,70,64,59,64,48,46,91][ch]))
    def play(c,t,d,n,v):
        if c!=9:n+=key
        if v<=0:return
        for a,b in [(t,v),(t+d,0)]:
            notes.append((round(a*240),m.Message('note_on',channel=c,note=n,velocity=int(b))))
    # D minor, 32 bars. A modal counterphrase answers the opening pickup.
    harmony=[(50,53,57),(46,50,53),(48,52,55),(45,49,52),(50,53,57),(43,46,50),(45,49,52),(50,53,57)]
    call=[[62,65,69,74,72,69],[70,69,65,62,65,67],[67,64,60,67,69,70],[69,0,64,61,64,69],
          [74,0,77,76,74,69],[70,67,62,67,70,74],[73,69,64,69,73,76],[74,0,0,69,0,0]]
    reply=[[69,74,77,81,79,77],[77,74,70,74,77,81],[79,0,76,72,76,79],[76,73,69,64,0,69],
           [65,69,74,77,0,76],[74,70,67,62,0,67],[69,73,76,81,79,76],[74,0,0,0,0,0]]
    for bar in range(32):
        j=bar%8; section=bar//8; t=bar*6
        root,third,fifth=harmony[j]; chord=[root,third,fifth]
        rising=section in (1,3)
        melody=(reply if rising else call)[j][:]
        if variant%2 and j in (0,2,4,5):melody[1],melody[2]=melody[2],melody[1]
        if section==2:melody=[root+12,0,third+12,fifth+12,0,third+12]
        for i,pitch in enumerate(melody):
            if not pitch or (soft and i in (1,4)):continue
            dur=next((k-i for k in range(i+1,6) if melody[k] and not (soft and k in (1,4))),6-i)
            vel=77+(9 if i%3==0 else -6)
            play(1 if section==2 or j in (1,3) else 0,t+i,dur*.88,pitch,vel)
            if section==3:play(11,t+i+.025,dur*.85,pitch,57)
        for n in chord:
            play(12,t,5.82,n+12,49 if soft else 60)
            if rising and not soft:play(6,t+3,2.72,n+12,61)
        for i,n in enumerate([root,fifth,third+12,fifth+12,third+12,fifth]):
            play(5 if soft else 4,t+i+.03,.82,n+12,63 if i%3 else 83)
            if not soft and section!=2:
                play(2,t+i,.48,[root,third,fifth][i%3]+12,70 if i%3 else 87)
                play(3,t+i+.04,.65,root if i%3==0 else fifth,75)
        for i,n in [(0,root),(3,fifth)]:
            play(7,t+i,2.76,n-12,75 if soft else 94)
            play(9,t+i,.6,36 if i==0 else 41,52 if soft else 108)
            if not soft:play(10,t+i,.75,42 if i==0 else 45,96)
        if not soft:
            for i in [2,3,5]:play(9,t+i,.31,38 if i==3 else 37,95 if i==3 else 58)
            for i in range(6):play(9,t+i,.24,42 if i%3 else 46,49+i*3)
            if j==0:play(9,t,2,49,92)
            if j in [3,7]:
                for i,n in enumerate([50,48,47,45,43,41]):play(9,t+3+i*.5,.39,n,72+8*i)
        elif j%2:play(9,t+3,.8,54,51)
        if j in [0,4] and not soft:play(8,t,2.6,root-12,101)
    last=0
    for tick,msg in sorted(notes,key=lambda pair:pair[0]):
        tr.append(msg.copy(time=tick-last));last=tick
    midi.save(scratch/'t.mid')
    run('fluidsynth','-ni','-g','0.62','-r','32000','-F',scratch/'mix.wav',os.environ['SF2'],scratch/'t.mid')
    y,sr=sf.read(scratch/'mix.wav')
    length=round(32*3*60/bpm*sr)
    head=y[:length].copy()
    tail=y[length:length+sr*2]
    head[:len(tail)]+=tail*np.linspace(1,0,len(tail))[:,None]
    sf.write(scratch/'score.wav',head,sr)
    run('ffmpeg','-loglevel','error','-y','-i',scratch/'score.wav','-af','loudnorm=I=-17:TP=-2:LRA=8','-ar','32000','-b:a','128k',dest/(name+'.mp3'))
for cfg in [('harbor',105,3,73,21,0),('boarding',152,0,40,60,0),('grandline',147,2,21,40,1),
            ('wano',156,-2,77,106,0),('marineford',144,-3,56,60,1),('dressrosa',159,2,24,40,0),
            ('egghead',150,0,81,46,1),('elbaf',138,-2,60,71,0)]:
    score(*cfg)
sr=32000
t=np.arange(int(sr*.85))/sr
rng=np.random.default_rng(11)
for i,name in enumerate(['cut','crash','surge','strike']):
    noise=sosfilt(butter(2,[500+i*220,6400],fs=sr,btype='bandpass',output='sos'),rng.normal(size=t.size))
    tone=np.sin(2*np.pi*(t*(44+6*i)+3.8*(1-np.exp(-40*t))))
    y=.7*tone*np.exp(-11*t)+noise*(np.exp(-62*t)+.34*np.exp(-10*t))
    for f in [[1020,1573,2836,4900],[127,191,361,603],[248,493,743,1478],[218,337,493,856]][i]:
        y+=.14*np.sin(2*np.pi*f*t)*np.exp(-t*7)
    if i==2:y+=.25*noise*np.sin(t*141)*np.exp(-t*5)
    sf.write(dest/(name+'.mp3'),np.tanh(y*1.4)*.89,sr)
