"""Original battle-music rotation: seven contrasting styles rendered with FluidSynth + FluidR3 GM.

Run from the project root:
  SF2=/path/FluidR3_GM.sf2 FLUIDSYNTH=/path/fluidsynth python scripts/audio/battle.py
Writes public/assets/audio/revel/battle_<style>.mp3 (seamless loops). All melodies are generated
from seeded motifs over each style's own scale and progression: no existing theme is quoted.
"""
from pathlib import Path
import os, random, subprocess as sp, tempfile
import mido as m, numpy as np, soundfile as sf

DEST = Path('public/assets/audio/revel'); DEST.mkdir(parents=True, exist_ok=True)
SF2 = os.environ['SF2']; FS = os.environ.get('FLUIDSYNTH', 'fluidsynth')
work = Path(tempfile.mkdtemp())
DR = 9  # GM drum channel

# Style: tempo, beats/bar, subdivision per beat, tonic midi, scale (semitones), progression (scale degrees),
# instruments {role: program}, drum kit pattern builder name, swing.
STYLES = {
 'shanty':    dict(bpm=118, beats=2, sub=3, tonic=62, scale=[0,2,4,5,7,9,10], prog=[0,0,3,4, 0,5,3,4, 3,0,4,0, 5,3,4,4],
                   inst=dict(lead=40, lead2=21, harm=25, bass=32, pad=48), drums='jig', swing=0, seed=11),
 'wano':      dict(bpm=150, beats=4, sub=2, tonic=57, scale=[0,1,5,7,8], prog=[0,0,3,2, 0,4,3,0, 3,3,0,2, 4,3,2,0],
                   inst=dict(lead=106, lead2=77, harm=107, bass=33, pad=49), drums='taiko', swing=0, seed=23),
 'flamenco':  dict(bpm=182, beats=4, sub=2, tonic=64, scale=[0,1,4,5,7,8,10], prog=[0,6,5,4, 0,6,5,4, 3,2,1,0, 3,2,1,0],
                   inst=dict(lead=56, lead2=73, harm=24, bass=32, pad=48), drums='palmas', swing=0, seed=37),
 'orchestral':dict(bpm=152, beats=4, sub=2, tonic=62, scale=[0,2,3,5,7,8,10], prog=[0,5,2,6, 0,5,3,4, 5,3,0,4, 5,6,4,4],
                   inst=dict(lead=61, lead2=60, harm=48, bass=43, pad=52), drums='timpani', swing=0, seed=41),
 'brassrock': dict(bpm=178, beats=4, sub=2, tonic=65, scale=[0,2,4,5,7,9,11], prog=[0,4,5,3, 0,4,3,4, 5,3,0,4, 5,3,1,4],
                   inst=dict(lead=61, lead2=66, harm=30, bass=34, pad=62), drums='rock', swing=0, seed=53),
 'techfunk':  dict(bpm=126, beats=4, sub=4, tonic=60, scale=[0,2,3,5,7,9,10], prog=[0,0,3,3, 5,5,4,4, 0,0,3,3, 5,4,6,4],
                   inst=dict(lead=81, lead2=7, harm=4, bass=38, pad=89), drums='funk', swing=.06, seed=67),
 'norse':     dict(bpm=140, beats=4, sub=2, tonic=59, scale=[0,2,3,5,7,9,10], prog=[0,6,5,6, 0,6,3,4, 5,6,0,0, 3,4,0,0],
                   inst=dict(lead=109, lead2=40, harm=52, bass=43, pad=48), drums='war', swing=0, seed=79),
}
CH = dict(lead=0, lead2=1, harm=2, bass=3, pad=4)

def degree(sty, d, octave=0):
    sc = sty['scale']; n = len(sc)
    return sty['tonic'] + sc[d % n] + 12 * (d // n + octave)

def chord(sty, root):
    return [root, root + 2, root + 4]

def motif(rng, steps):
    """A singable motif: mostly stepwise, a leap, rests, ending on a chord tone."""
    out, cur = [], rng.choice([0, 2, 4])
    for i in range(steps):
        if i and rng.random() < .22: out.append(None); continue
        cur += rng.choice([-1, 1, 1, -2, 2, 0, 3, -3][:6 if i % 2 else 8])
        cur = max(-2, min(9, cur)); out.append(cur)
    return out

def build(name, sty):
    rng = random.Random(sty['seed'])
    tpb = 480; spb = sty['sub']; beats = sty['beats']; step = tpb // spb
    bar_steps = beats * spb
    ev = []
    def note(ch, t, dur, n, v):
        if n is None or v <= 0: return
        sw = int(step * sty['swing']) if (t // step) % 2 else 0
        ev.append((t + sw, m.Message('note_on', channel=ch, note=int(n), velocity=int(min(127, v)))))
        ev.append((t + sw + max(30, dur - 10), m.Message('note_on', channel=ch, note=int(n), velocity=0)))
    A = motif(rng, bar_steps * 2); B = motif(rng, bar_steps * 2); C = motif(rng, bar_steps * 2)
    form = ['intro'] * 4 + ['A'] * 8 + ['A2'] * 8 + ['B'] * 8 + ['A'] * 8   # 36 bars
    prog = sty['prog']
    for bar, sec in enumerate(form):
        t0 = bar * bar_steps * step
        root = prog[bar % len(prog)]
        tri = chord(sty, root)
        intense = sec in ('A2', 'B') or bar >= 28
        # pad / harmony
        for d in tri:
            note(CH['pad'], t0, bar_steps * step, degree(sty, d, -1), 46 if sec == 'intro' else 54)
        # rhythmic harmony (strum / ostinato)
        for s in range(bar_steps):
            accent = s % spb == 0
            if name in ('shanty', 'flamenco', 'brassrock') and (accent or (s % spb == spb - 1 and intense)):
                for k, d in enumerate(tri): note(CH['harm'], t0 + s * step + 12 * k, step, degree(sty, d, 0), 82 if accent else 64)
            elif name in ('orchestral', 'norse', 'wano') and sec != 'intro':
                d = tri[(s // 1) % 3] if name != 'wano' else tri[s % 2 * 2]
                note(CH['harm'], t0 + s * step, step, degree(sty, d, 0 if s % 2 else 1), 70 if accent else 56)
            elif name == 'techfunk' and s % 2 == 1:
                for d in tri: note(CH['harm'], t0 + s * step, step // 2, degree(sty, d, 0), 70)
        # bass
        for s in range(bar_steps):
            if name == 'techfunk':
                pat = [0, None, 0, 7, None, 0, 5, None]
                iv = pat[s % 8]
                if iv is not None: note(CH['bass'], t0 + s * step, step, degree(sty, root, -2) + iv, 100)
            elif s % spb == 0:
                b = degree(sty, root, -2) + (7 if (s // spb) % 2 and name != 'wano' else 0)
                note(CH['bass'], t0 + s * step, step * spb - 20, b, 98)
        # melody
        if sec != 'intro':
            mot = {'A': A, 'A2': A, 'B': B}[sec] if sec != 'B' or bar % 4 < 2 else C
            half = (bar % 2) * bar_steps
            for s in range(bar_steps):
                d = mot[half + s]
                if d is None: continue
                ln = 1
                while s + ln < bar_steps and mot[half + s + ln] is None and ln < spb * 2: ln += 1
                v = 96 if s % spb == 0 else 82
                lead = CH['lead2'] if (sec == 'A2' and bar % 4 >= 2) else CH['lead']
                note(lead, t0 + s * step, ln * step, degree(sty, d + root, 1 if name != 'norse' else 0), v)
                if intense and sec != 'B': note(CH['lead2'], t0 + s * step, ln * step, degree(sty, d + root - 2, 1), v - 26)
        # drums
        for s in range(bar_steps):
            t = t0 + s * step; beat = s % spb == 0; b = s // spb
            dk = sty['drums']
            if dk == 'rock':
                if beat and b % 2 == 0: note(DR, t, step, 36, 112)
                if beat and b % 2 == 1: note(DR, t, step, 38, 110)
                note(DR, t, step, 42 if not intense else 46 if s % 4 == 2 else 42, 70)
                if s == bar_steps - 1 and bar % 4 == 3: note(DR, t, step, 49, 100)
            elif dk == 'funk':
                if s in (0, 6, 10): note(DR, t, step, 36, 110)
                if s in (4, 12): note(DR, t, step, 38, 108)
                note(DR, t, step, 42, 64 + 18 * (s % 2 == 0))
                if s in (7, 15) and intense: note(DR, t, step, 39, 80)
            elif dk == 'jig':
                if beat: note(DR, t, step, 36 if b == 0 else 45, 104)
                note(DR, t, step, 54, 58 + 20 * beat)
                if intense and s % 3 == 2: note(DR, t, step, 42, 60)
            elif dk == 'taiko':
                if s in (0, 3, 4): note(DR, t, step, 41 if s else 35, 118)
                if s == 6: note(DR, t, step, 43, 104)
                if intense and s in (1, 5, 7): note(DR, t, step, 45, 84)
                if beat: note(DR, t, step, 75, 70)
            elif dk == 'palmas':
                if s in (0, 3, 6): note(DR, t, step, 39, 104)
                note(DR, t, step, 85, 66 + 22 * beat)
                if beat and b in (0, 2): note(DR, t, step, 36, 96)
            elif dk == 'timpani':
                if beat: note(DR, t, step, 36, 100 if b % 2 == 0 else 84)
                if intense and s % 2: note(DR, t, step, 38, 70)
                if bar % 4 == 3 and s >= bar_steps - 2: note(DR, t, step, 49, 104)
            elif dk == 'war':
                if s in (0, 2, 3): note(DR, t, step, 41, 116)
                if s in (4, 6): note(DR, t, step, 36, 112)
                if intense: note(DR, t, step, 42, 56)
            if dk in ('timpani', 'norse', 'war') and beat and b in (0, 2):
                note(5, t, step * spb, degree(sty, root, -2), 96)  # timpani on ch5
    mid = m.MidiFile(ticks_per_beat=tpb); tr = m.MidiTrack(); mid.tracks.append(tr)
    tr.append(m.MetaMessage('set_tempo', tempo=m.bpm2tempo(sty['bpm'])))
    for role, ch in CH.items():
        tr.append(m.Message('program_change', channel=ch, program=sty['inst'][role]))
        tr.append(m.Message('control_change', channel=ch, control=91, value=46))
        tr.append(m.Message('control_change', channel=ch, control=10, value={0: 58, 1: 76, 2: 44, 3: 64, 4: 64}[ch]))
    tr.append(m.Message('program_change', channel=5, program=47))
    last = 0
    for t, msg in sorted(ev, key=lambda e: (e[0], e[1].velocity)):
        tr.append(msg.copy(time=t - last)); last = t
    loop_ticks = len(form) * bar_steps * step
    return mid, loop_ticks, tpb

for name, sty in STYLES.items():
    mid, loop_ticks, tpb = build(name, sty)
    mid.save(work / 't.mid')
    sp.run([FS, '-ni', '-g', '0.6', '-r', '44100', '-F', str(work / 'mix.wav'), SF2, str(work / 't.mid')], check=True, stdout=sp.DEVNULL)
    y, sr = sf.read(work / 'mix.wav')
    tempo = m.bpm2tempo(sty['bpm'])
    length = round(m.tick2second(loop_ticks, tpb, tempo) * sr)
    head = y[:length].copy(); tail = y[length:length + sr * 2]
    head[:len(tail)] += tail * np.linspace(1, 0, len(tail))[:, None]   # fold release tail into the loop start
    sf.write(work / 'loop.wav', head, sr)
    sp.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(work / 'loop.wav'), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=8',
            '-ar', '44100', '-b:a', '160k', str(DEST / f'battle_{name}.mp3')], check=True)
    print(name, round(length / sr, 1), 's', flush=True)
