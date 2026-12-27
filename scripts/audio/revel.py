"""Grandline festival score in 4/4. Requires FluidSynth, FluidR3 GM, ffmpeg, numpy, mido, scipy and soundfile."""
from pathlib import Path
import os, subprocess as sp, tempfile
import mido as m, numpy as np, soundfile as sf
from scipy.signal import butter,sosfilt
dest=Path('public/assets/audio/revel')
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
    for ch,pr in enumerate([lead,answer,24,43,45,105,61,33,47,0,116,40,48]):
        if ch!=9:tr.append(m.Message('program_change',channel=ch,program=pr))
        tr.append(m.Message('control_change',channel=ch,control=10,value=[54,84,38,77,95,27,70,64,59,64,48,46,91][ch]))
    def play(c,t,d,n,v):
        if c!=9:n+=key
        if v<=0:return
        for a,b in [(t,v),(t+d,0)]:
            notes.append((round(a*240),m.Message('note_on',channel=c,note=n,velocity=int(b))))
    # Eight-bar chorus, answering verse and half-time bridge. Time in eighths.
    chords=[(48,52,55),(43,47,50),(45,48,52),(41,45,48),(50,53,57),(40,43,47)]
    changes=[[0,1,2,3,0,4,1,0],[3,0,4,1,2,3,1,0],[2,5,3,0,4,2,3,1]]
    hook=[[72,0,76,79,0,76,74,72],[71,74,0,79,0,0,76,74],
          [72,0,69,72,76,0,81,79],[77,76,72,0,69,0,0,67],
          [67,72,76,0,79,0,84,83],[81,0,77,74,0,72,74,77],
          [79,0,74,71,67,71,74,79],[76,0,72,0,0,0,67,71]]
    verse=[[69,72,0,77,0,76,77,81],[79,0,76,0,72,0,67,0],
           [65,69,74,0,77,74,69,0],[71,0,74,79,0,0,83,79],
           [81,0,79,76,72,0,69,72],[77,0,76,72,0,69,72,77],
           [74,71,67,0,74,0,76,74],[72,0,0,0,0,67,69,71]]
    for bar in range(48):
        j=bar%8; section=bar//8; t=bar*8
        part=[0,1,0,2,1,0][section]
        root,third,fifth=chords[changes[part][j]]
        bridge=part==2
        finale=section in (2,5)
        melody=(hook if not part else verse)[j][:]
        if bridge:melody=[root+24,0,0,fifth+12,third+24,0,0,0]
        if variant%2 and j%2==0:melody[2:5]=melody[3:5]+melody[2:3]
        if variant%3==2 and j in (1,3,5):melody[4:]=[third+24,fifth+24,0,root+24]
        if variant>=4 and not bridge and j%2:melody[0:3]=[fifth+24,third+24,root+24]
        if j==7 and section==5:melody=[72,0,79,0,72,0,0,0]
        swing=[.12,.04,.18,.01,.09,.15,0,.13][variant]
        for i,pitch in enumerate(melody):
            if not pitch:continue
            dur=next((k-i for k in range(i+1,8) if melody[k]),8-i)
            start=t+i+swing*(i%2)
            c=1 if (j%2 or bridge) else 0
            if section in (2,4):c=1-c
            if i==0 and j in (2,6) and not bridge:play(c,start-.23,.19,pitch-2,58)
            play(c,start,dur*.83,pitch,91 if not i%2 else 79)
            if finale:play(11,start+.03,dur*.76,pitch-12,79)
        for k,n in enumerate([root,third,fifth]):
            if section or soft:play(12,t,7.8,n+12,51 if bridge else 39)
            for i in ([3,7] if bridge else [1,3,5,7]):
                play(2,t+i+.028*k+swing,.55,n+12,78 if i in (3,7) else 64)
            if finale or j==7:
                for i in ([0,3,6] if j%2 else [0,5]):play(6,t+i,.67,n+12,74)
        if not bridge:
            for i,n in enumerate([root,third,fifth,third,root,fifth,third,fifth]):
                if section==0 and i%2:continue
                play(5 if variant in (0,2,3,7) else 4,t+i+.02+swing*(i%2),.64,n+12,60+i%3*6)
        for i,n in ([(0,root),(4,fifth)] if bridge else [(0,root),(2,fifth),(3,root+12),(5,third),(6,fifth)]):
            play(7,t+i,1.55 if i in (0,4) else .82,n-12,91 if i==0 else 80)
        for i in ([0,4] if bridge else [0,3,4,6.5]):
            play(9,t+i,.4,36,87 if soft else 109)
        for i in ([4] if bridge else [2,6]):
            play(9,t+i,.48,37 if soft and not finale else 38,98)
            if not bridge:play(9,t+i+.035,.32,39,76)
        for i in range(8):
            play(9,t+i+swing*(i%2),.28,46 if i==7 and not bridge else 42,49+16*(i%2))
            if i in (1,5,7):play(9,t+i+.04,.25,54,57)
        if j==0:play(9,t,2,49,80)
        if j in (3,7):
            for i,n in enumerate([50,48,47,45,43,41]):play(9,t+5+i*.5,.39,n,64+9*i)
        if not soft and not bridge:
            play(10,t,.75,42,94)
            if j in (0,4):play(8,t,2.6,root-12,100)
    last=0
    for tick,msg in sorted(notes,key=lambda pair:pair[0]):
        tr.append(msg.copy(time=tick-last));last=tick
    midi.save(scratch/'t.mid')
    run('fluidsynth','-ni','-g','0.62','-r','44100','-F',scratch/'mix.wav',os.environ['SF2'],scratch/'t.mid')
    y,sr=sf.read(scratch/'mix.wav')
    length=round(48*4*60/bpm*sr)
    head=y[:length].copy()
    tail=y[length:length+sr*2]
    head[:len(tail)]+=tail*np.linspace(1,0,len(tail))[:,None]
    sf.write(scratch/'score.wav',head,sr)
    run('ffmpeg','-loglevel','error','-y','-i',scratch/'score.wav','-af','loudnorm=I=-17:TP=-2:LRA=8','-ar','44100','-b:a','160k',dest/(name+'.mp3'))

for cfg in [('harbor',135,2,21,73,0),('boarding',166,2,40,56,1),('grandline',155,0,21,40,2),
            ('wano',162,-3,77,106,3),('marineford',158,-2,56,40,4),('dressrosa',164,3,24,21,5),
            ('egghead',160,0,80,11,6),('elbaf',149,-2,71,40,7)]:
    score(*cfg)
