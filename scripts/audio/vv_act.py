"""Acts out every hero voice line with licensed VOICEVOX voices (engine 0.26.2, port 50121).

  <python with numpy, soundfile, requests> scripts/audio/vv_act.py [hero ...]

Writes public/assets/audio/act/ja/<hero>-<form>-<key>.mp3 (skill names out of calls.txt and
directions.txt) and act/ja/cry/<hero>-<name>.mp3 out of cries.py: c0..c4 (skills), u0 u1 (lead into the
ultimate), go, low, win, g0..g5 (basic attacks). A hero's voice is the one in vv_cast.CAST, its
moods are other styles of the same voice actor.

Acting: the engine reads a sentence evenly, so each mood bends it. The phrase speeds up towards its last
beat, the pitch climbs to a peak, and the last vowel is held as several beats that tremble and then let
go. Loudness follows the same curve. Clean chain, one MP3 encode, no distortion.
"""
from io import BytesIO
from pathlib import Path
import ast, subprocess, sys
import numpy as np, requests, soundfile as sf

sys.path.insert(0, str(Path(__file__).parent))
from cries import CRIES

API = 'http://127.0.0.1:50121/'
OUT = Path('public/assets/audio/act/ja')
S = requests.Session()

def cast():
    """CAST of vv_cast.py without running that script."""
    tree = ast.parse(Path(__file__).with_name('vv_cast.py').read_text(encoding='utf-8'))
    node = next(n for n in tree.body if isinstance(n, ast.Assign) and n.targets[0].id == 'CAST')
    return ast.literal_eval(node.value)

# rise: climb to the peak (ln Hz). hold: beats and length of the held vowel. shake: tremble on it.
# drop: how far the voice lets go at the end. draw: length of the first beat (a drawl above 1).
MOODS = {
 'hot':    dict(speed=1.17, inton=1.0, rise=.17, hold=(4, .078), shake=.030, drop=.15, draw=1.0, start=.62),
 'cool':   dict(speed=1.12, inton=.95, rise=.07, hold=(1, .070), shake=.0,   drop=.12, draw=1.0, start=.80),
 'proud':  dict(speed=1.02, inton=1.1, rise=.12, hold=(3, .092), shake=.018, drop=.20, draw=1.30, start=.74),
 'brute':  dict(speed=1.02, inton=1.0, rise=.10, hold=(4, .092), shake=.020, drop=.22, draw=1.15, start=.66),
 'bounce': dict(speed=1.16, inton=1.05, rise=.13, hold=(2, .070), shake=.0,  drop=-.05, draw=1.0, start=.74),
 'lady':   dict(speed=1.08, inton=1.05, rise=.11, hold=(2, .082), shake=.012, drop=.12, draw=1.05, start=.72),
 'soft':   dict(speed=1.04, inton=1.0, rise=.05, hold=(1, .090), shake=.0,   drop=.09, draw=1.12, start=.80),
 'elder':  dict(speed=1.07, inton=1.05, rise=.13, hold=(3, .084), shake=.018, drop=.18, draw=1.18, start=.68),
}
# How hard each kind of line is played.
KIND = {'c': (1.0, 1.04, 1.0), 'u': (1.25, 1.06, 1.3), 'go': (.7, 1.0, .8), 'low': (.75, .96, .7), 'win': (.6, 1.0, .8),
        'n': (.85, 1.0, .7), 'r': (1.3, 1.0, 1.5)}                   # n: a skill's name, r: the ultimate's
# Longest a line may take (seconds): it has to fit inside the move it belongs to.
LIMIT = {'c': .95, 'u': 1.3, 'go': 1.9, 'low': 1.9, 'win': 1.5, 'g': .5, 'n': 1.15, 'r': 1.35}
# Anger, joy, pain: other styles of the same voice actor for some kinds of line ('u' also covers 'r').
STYLES = {
 'zoro': dict(go=11, win=11), 'zoro_pre_ts': dict(go=11, win=11),
 'franky_pre_ts': dict(low=40), 'franky_cyborg': dict(low=40),
 'ace_flame': dict(u=40, low=40, go=39, win=39),
 'kaido': dict(u=81, low=83), 'loki_elbaf': dict(low=82, win=83), 'garp_fist': dict(u=81),
 'jinbe_tide': dict(u=81, low=82, win=83), 'whitebeard_quake': dict(low=82, win=84),
 'chopper_pre_ts': dict(u=34, go=32, low=33, win=32), 'chopper_monster': dict(win=12),
 'robin_pre_ts': dict(u=18, low=16), 'robin_bloom': dict(u=18, low=16),
 'aokiji_frost': dict(u=101), 'enel_god': dict(u=123, low=123), 'doflamingo_string': dict(go=122, win=122),
 'bigmom_soul': dict(go=27, win=27), 'marco_phoenix': dict(u=118, win=119), 'shanks_crimson': dict(go=119, win=119),
}
GRUNTS = {
 'hot':    ['ハァッ', 'オラッ', 'ウラッ', 'ヤァッ', 'ドリャアッ', 'ウオォッ'],
 'cool':   ['フッ', 'ハッ', 'シッ', 'セッ', 'ハァッ', 'ゼァッ'],
 'proud':  ['フンッ', 'ハッ', 'ソラッ', 'ホレッ', 'ハハァッ', 'ヌゥンッ'],
 'brute':  ['ヌンッ', 'フンッ', 'グオッ', 'ガァッ', 'ヌオォッ', 'ウガァッ'],
 'bounce': ['エイッ', 'ヤッ', 'トウッ', 'ソレッ', 'エーイッ', 'ヤァーッ'],
 'lady':   ['ハッ', 'ヤッ', 'エイッ', 'ソコッ', 'ハァッ', 'セェイッ'],
 'soft':   ['ハッ', 'フッ', 'ソッ', 'ヤッ', 'ハァッ', 'フゥンッ'],
 'elder':  ['ムンッ', 'ハッ', 'セイッ', 'ホッ', 'ドリャッ', 'カァッ'],
}

def shape(q, mood, force=1.0, hold=1.0):
    m = MOODS[mood]
    phrases = q['accent_phrases']
    beats = [b for p in phrases for b in p['moras']]
    voiced = [b for b in beats if b['pitch']]
    if not voiced:
        return
    base = float(np.mean([b['pitch'] for b in voiced]))
    last = [b for b in phrases[-1]['moras'] if b['pitch']] or voiced[-1:]
    beats[0]['vowel_length'] *= m['draw']
    for i, b in enumerate(beats):                       # hurry towards the last phrase
        if b not in phrases[-1]['moras']:
            b['vowel_length'] *= 1 - .12 * i / max(1, len(beats))
    for i, b in enumerate(last):                        # climb through the last phrase
        b['pitch'] = max(b['pitch'], base) + m['rise'] * force * (i + 1) / len(last)
    # the final vowel, held: a run of beats on the same vowel
    end = phrases[-1]['moras'][-1]
    if end['vowel'] in ('N', 'cl', 'pau') or not end['pitch']:
        spoken = [b for b in phrases[-1]['moras'] if b['pitch'] and b['vowel'] not in ('N', 'cl', 'pau')]
        if spoken:
            spoken[-1]['vowel_length'] *= 1.25
        return
    n = max(1, round(m['hold'][0] * hold))
    top = end['pitch']
    end['vowel_length'] = max(end['vowel_length'], .085)
    for k in range(1, n + 1):
        x = k / n
        phrases[-1]['moras'].append(dict(
            text=end['text'], consonant=None, consonant_length=None, vowel=end['vowel'].lower(),
            vowel_length=m['hold'][1] * (1.25 if k == n else 1),
            pitch=top + m['shake'] * force * (1 if k % 2 else -1) - m['drop'] * x * x))

def synth(text, voice, mood, kind, style):
    sid, pitch, pace, inton = voice
    sid = style or sid
    m = MOODS[mood]
    grunt = kind == 'g'
    force, speed, hold = (.8, 1.1, .5) if grunt else KIND[kind]
    q = S.post(API + 'audio_query', params=dict(text=text + '！', speaker=sid), timeout=60).json()
    shape(q, mood, force, hold)
    spoken = sum((b['consonant_length'] or 0) + b['vowel_length'] for p in q['accent_phrases'] for b in p['moras'])
    pauses = sum(p['pause_mora']['vowel_length'] for p in q['accent_phrases'] if p.get('pause_mora')) * .4
    tempo = min(1.55, max(pace if kind in 'nr' else m['speed'] * speed, (spoken + pauses) / LIMIT[kind]))
    q.update(speedScale=tempo, pitchScale=pitch + (.03 if kind in 'ur' else .015),
             intonationScale=min(1.9, inton * m['inton']), volumeScale=1.0, prePhonemeLength=.02,
             postPhonemeLength=.07, pauseLengthScale=.4, outputSamplingRate=48000, outputStereo=False)
    r = S.post(API + 'synthesis', params=dict(speaker=sid), json=q, timeout=120)
    r.raise_for_status()
    x, sr = sf.read(BytesIO(r.content))
    return x, sr

def swell(x, sr, start):
    """Starts held back and opens up by the middle of the line."""
    n = len(x)
    t = np.linspace(0, 1, n)
    return x * (start + (1 - start) * np.clip(t / .55, 0, 1) ** 1.4)

def let_go(x, sr, sec):
    """Fades the very end, so no line stops in the middle of a wave."""
    k = min(len(x), int(sec * sr))
    x = x.copy()
    x[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    return x

def level(x, sr, target=-15.0, ceiling=.82):
    """Same loudness for every line, measured where the voice sounds, then a look-ahead limiter.
    (ffmpeg's loudnorm guesses on clips this short: lines came out up to 7 dB apart.)"""
    w = int(.02 * sr)
    rms = np.array([np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, max(1, len(x) - w), w)])
    voice = rms[rms > rms.max() * .18]
    x = x * 10 ** (target / 20) / max(1e-6, np.sqrt(np.mean(voice ** 2)))
    b = int(.001 * sr)
    n = len(x) // b + 1
    peak = np.array([np.abs(x[i * b:(i + 1) * b]).max(initial=0) for i in range(n)])
    need = np.minimum(1, ceiling / np.maximum(peak, 1e-9))
    wide = np.lib.stride_tricks.sliding_window_view(np.pad(need, 6, mode='edge'), 13).min(axis=1)
    soft = np.convolve(np.pad(wide, 5, mode='edge'), np.ones(11) / 11, mode='valid')
    return x * np.interp(np.arange(len(x)), np.arange(n) * b + b / 2, soft)

def soften(x, sr, cross=5200.0, share=.36):
    """Keeps 's' and 'ts' under the vowels. Shouted, the engine makes them as loud as the voice
    itself, which sounds harsh on small speakers."""
    n = len(x) + 4096
    f = np.fft.rfft(x, n)
    hz = np.fft.rfftfreq(n, 1 / sr)
    high = np.fft.irfft(f * (hz ** 6 / (hz ** 6 + cross ** 6)), n)[:len(x)]
    body = x - high
    w = int(.02 * sr)
    rms = np.array([np.sqrt(np.mean(body[i:i + w] ** 2)) for i in range(0, max(1, len(x) - w), w)])
    limit = share * np.sqrt(np.mean(rms[rms > rms.max() * .18] ** 2))
    b = int(.002 * sr)
    k = len(x) // b + 1
    env = np.array([np.sqrt(np.mean(high[max(0, i * b - b):(i + 2) * b] ** 2)) if i * b < len(x) else 0 for i in range(k)])
    need = np.minimum(1, limit / np.maximum(env, 1e-9))
    wide = np.lib.stride_tricks.sliding_window_view(np.pad(need, 2, mode='edge'), 5).min(axis=1)
    gain = np.convolve(np.pad(wide, 2, mode='edge'), np.ones(5) / 5, mode='valid')
    return body + high * np.interp(np.arange(len(x)), np.arange(k) * b + b / 2, gain)

def hall(x, sr, sec=.85, wet=.15):
    """A short arena tail behind the line that leads into an ultimate."""
    n = int(sec * sr)
    rng = np.random.default_rng(7)
    ir = rng.standard_normal(n) * np.exp(-6.2 * np.arange(n) / n)
    f = np.fft.rfft(ir)
    hz = np.fft.rfftfreq(n, 1 / sr)
    f *= 1 / (1 + (hz / 3200) ** 2) * (hz > 220)
    ir = np.fft.irfft(f, n)
    ir /= np.sqrt(np.sum(ir ** 2))
    size = len(x) + n
    tail = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)
    out = np.zeros(len(x) + int(.42 * sr))
    out[:len(x)] = x
    late = int(.016 * sr)
    m = min(len(out) - late, len(tail))
    out[late:late + m] += wet * tail[:m]
    fade = int(.2 * sr)
    out[-fade:] *= np.linspace(1, 0, fade) ** 2
    return out

def master(x, sr, path):
    loud = np.flatnonzero(np.abs(x) > .012 * np.abs(x).max())
    x = let_go(x[max(0, loud[0] - int(.004 * sr)):loud[-1] + int(.05 * sr)], sr, .03)
    f = np.fft.rfft(x, len(x) + 2048)                    # 75 Hz high-pass: no rumble, no thump
    hz = np.fft.rfftfreq(len(x) + 2048, 1 / sr)
    x = np.fft.irfft(f * (hz ** 4 / (hz ** 4 + 75.0 ** 4)), len(x) + 2048)[:len(x)]
    x = level(soften(x, sr), sr)
    x[:int(.004 * sr)] *= np.linspace(0, 1, int(.004 * sr))
    buf = BytesIO()
    sf.write(buf, x, sr, format='WAV', subtype='PCM_24')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', 'pipe:0', '-ar', '48000', '-ac', '1',
                    '-c:a', 'libmp3lame', '-b:a', '128k', str(path)], input=buf.getvalue(), check=True)
    return len(x) / sr

def table(name):
    rows = (r.split() for r in Path(__file__).with_name(name + '.txt').read_text(encoding='utf-8').splitlines())
    return {k: v for k, *v in rows}

def names(hero, calls, directions):
    """(file, kind, text) of every skill name, form by form."""
    moves = calls[hero][2:]
    for form in range(len(moves) // 3):
        dirs = directions[hero]
        if len(dirs) > 4:
            dirs = dirs[4 * form:4 * form + 4]
        for key, text in zip('qerabcd', moves[3 * form:3 * form + 3] + dirs, strict=True):
            if hero.startswith('luffy') and not text.startswith('ゴムゴムの'):
                text = 'ゴムゴムの、' + text
            yield f'{hero}-{form}-{key}', 'r' if key == 'r' else 'n', text

def make(hero, voices, calls, directions):
    mood, cries, leads, go, low, win = CRIES[hero]
    jobs = [(f'cry/{hero}-c{i}', 'c', t) for i, t in enumerate(cries)]
    jobs += [(f'cry/{hero}-u{i}', 'u', t) for i, t in enumerate(leads)]
    jobs += [(f'cry/{hero}-{n}', n, t) for n, t in (('go', go), ('low', low), ('win', win))]
    jobs += [(f'cry/{hero}-g{i}', 'g', t) for i, t in enumerate(GRUNTS[mood])]
    jobs += names(hero, calls, directions)
    done, took = {}, []
    for name, kind, text in jobs:
        path = OUT / f'{name}.mp3'
        if path.exists():
            continue
        if (kind, text) in done:
            path.write_bytes(done[kind, text].read_bytes())
            continue
        x, sr = synth(text, voices[hero], mood, kind, STYLES.get(hero, {}).get('u' if kind == 'r' else kind))
        start = MOODS[mood]['start']
        x = swell(x, sr, .9 if kind == 'g' else max(start, .78) if kind in 'nr' else start)
        if kind in 'ur':
            x = hall(let_go(x, sr, .06), sr)
        took.append(master(x, sr, path))
        done[kind, text] = path
    print(f'{hero} {mood}: {len(took)} lines, {sum(took):.0f} s of voice', flush=True)

if __name__ == '__main__':
    (OUT / 'cry').mkdir(parents=True, exist_ok=True)
    voices, calls, directions = cast(), table('calls'), table('directions')
    missing = set(voices) - set(CRIES)
    assert not missing, f'no lines for {missing}'
    for hero in sys.argv[1:] or CRIES:
        make(hero, voices, calls, directions)
