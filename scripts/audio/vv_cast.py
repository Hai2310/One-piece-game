"""Hero skill calls + attack grunts with licensed VOICEVOX character voices (engine 0.26.2, port 50121).

First version of the voices. The game now plays the acted ones of vv_act.py, which takes its CAST from here.

Run from the project root with the engine up:  python scripts/audio/vv_cast.py
Writes public/assets/audio/vv/ja/<hero>-<form>-<key>.mp3 and vv/ja/grunt/<hero>-<0..5>.mp3.
No recordings of anime actors are used. Credit every voice listed in CREDITS (Settings shows it).
Clean chain: 48 kHz synthesis -> high-pass -> loudness normalise -> true-peak limit -> one MP3 encode.
"""
from pathlib import Path
from io import BytesIO
import subprocess, requests, numpy as np, soundfile as sf

API = 'http://127.0.0.1:50121/'
OUT = Path('public/assets/audio/vv/ja'); (OUT / 'grunt').mkdir(parents=True, exist_ok=True)
S = requests.Session()

# hero: (style id, pitchScale, speedScale, intonationScale). Speaker names in CREDITS.
CAST = {
 'luffy': (73, .04, 1.14, 1.75), 'luffy_post_ts': (73, .0, 1.12, 1.7),
 'zoro': (40, -.03, 1.08, 1.35), 'zoro_pre_ts': (40, -.01, 1.1, 1.4),
 'sanji': (100, .0, 1.12, 1.5), 'sanji_pre_ts': (100, .02, 1.14, 1.55),
 'kaido': (82, -.09, .98, 1.4), 'nami_pre_ts': (8, .01, 1.12, 1.45), 'nami_storm': (8, -.01, 1.1, 1.45),
 'usopp_sogeking': (67, .05, 1.16, 1.8), 'usopp_snipe': (67, .03, 1.14, 1.75),
 'chopper_pre_ts': (12, .03, 1.1, 1.35), 'chopper_monster': (34, -.05, 1.04, 1.25),
 'robin_pre_ts': (17, -.02, 1.04, 1.05), 'robin_bloom': (17, -.04, 1.02, 1.05),
 'franky_pre_ts': (39, -.04, 1.1, 1.8), 'franky_cyborg': (39, -.06, 1.08, 1.85),
 'brook_pre_ts': (21, .06, 1.1, 1.65), 'brook_soul': (21, .05, 1.08, 1.65),
 'jinbe_tide': (13, -.04, 1.0, 1.25), 'boa_empress': (65, .0, 1.02, 1.35),
 'smoker_white': (101, -.03, 1.04, 1.15), 'law_surgeon': (21, -.05, 1.06, 1.05),
 'ace_flame': (11, .03, 1.12, 1.55), 'enel_god': (122, .0, 1.0, 1.5),
 'magellan_venom': (88, -.07, .98, 1.35), 'marco_phoenix': (121, -.01, 1.06, 1.25),
 'doflamingo_string': (123, -.03, 1.04, 1.8), 'kizaru_light': (52, .03, .95, 1.6),
 'akainu_magma': (53, -.05, 1.04, 1.35), 'aokiji_frost': (99, -.02, .98, .95),
 'katakuri_mochi': (101, -.06, 1.02, 1.15), 'fujitora_gravity': (52, -.06, .98, 1.05),
 'bigmom_soul': (87, -.1, 1.0, 1.75), 'lucci_cp0': (21, -.09, 1.06, 1.1),
 'loki_elbaf': (81, -.1, 1.0, 1.55), 'sengoku_buddha': (53, -.02, 1.02, 1.6),
 'shanks_crimson': (118, -.04, 1.06, 1.3), 'garp_fist': (83, -.03, 1.04, 1.45),
 'whitebeard_quake': (81, -.07, .96, 1.4), 'blackbeard_dark': (53, .03, 1.06, 1.9),
 'rayleigh_dark': (52, -.02, 1.0, 1.2), 'roger_king': (51, .0, 1.04, 1.6),
}
CREDITS = ['満別花丸', '玄野武宏', '黒沢冴白', '青山龍星', '春日部つむぎ', '栗田まろん', '白上虎太郎', '九州そら',
           '剣崎雌雄', '波音リツ', '離途', '暁記ミタマ', '後鬼', '夜語トバリ', '雀松朱司', '麒ヶ島宗麟',
           '†聖騎士 紅桜†']
GRUNTS = ['ハッ！', 'セイッ！', 'オラッ！', 'ヤァッ！', 'ドリャアッ！', 'ウオラァッ！']

def synth(text, cast, ult=False, grunt=False):
    sid, pitch, speed, inton = cast
    q = S.post(API + 'audio_query', params=dict(text=text, speaker=sid), timeout=60).json()
    q.update(speedScale=speed * (.94 if ult else 1.0) * (1.08 if grunt else 1.0),
             pitchScale=pitch + (.03 if ult else .015 if not grunt else .02),
             intonationScale=inton * (1.1 if ult else 1.0), volumeScale=1.0,
             prePhonemeLength=.02, postPhonemeLength=.12 if ult else .06, pauseLengthScale=.45,
             outputSamplingRate=48000, outputStereo=False)
    phrases = q['accent_phrases']
    if phrases:
        last = phrases[-1]['moras']
        voiced = [m for m in last if m['pitch']]
        for i, m in enumerate(voiced):          # shout contour: lift the final phrase, hold its last vowel
            m['pitch'] += (.12 if ult else .06) * (1 - i / max(1, len(voiced)))
        if voiced and not grunt:
            voiced[-1]['vowel_length'] = min(.42, voiced[-1]['vowel_length'] * (1.9 if ult else 1.35))
    wav = S.post(API + 'synthesis', params=dict(speaker=sid), json=q, timeout=120).content
    x, sr = sf.read(BytesIO(wav))
    return x, sr

def master(x, sr, path, ult):
    nz = np.flatnonzero(np.abs(x) > .01 * np.abs(x).max())
    x = x[max(0, nz[0] - int(.005 * sr)):nz[-1] + int(.09 * sr)]
    tmp = Path('/tmp/claude-1000/vv_tmp.wav'); tmp.parent.mkdir(parents=True, exist_ok=True)
    sf.write(tmp, x, sr, subtype='PCM_24')
    af = ('highpass=f=75,' + ('aecho=0.9:0.5:55:0.08,' if ult else '') +
          'loudnorm=I=-15:TP=-1.5:LRA=7,alimiter=limit=0.9:level=disabled,afade=t=in:d=0.004')
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', str(tmp), '-af', af, '-ar', '48000', '-ac', '1',
                    '-c:a', 'libmp3lame', '-b:a', '192k', str(path)], check=True)

def lines(name):
    return {k: v for k, *v in (r.split() for r in Path('scripts/audio', name + '.txt').read_text().splitlines())}

direct = lines('directions')
for hero, (_, __, *moves) in lines('calls').items():
    cast = CAST[hero]; done = {}
    for form in range(len(moves) // 3):
        dirs = direct[hero]
        if len(dirs) > 4: dirs = dirs[4 * form:4 * form + 4]
        for key, call in zip('qerabcd', moves[3 * form:3 * form + 3] + dirs, strict=True):
            f = OUT / f'{hero}-{form}-{key}.mp3'
            if f.exists(): continue
            ult = key == 'r'
            text = call
            if hero.startswith('luffy') and not text.startswith('ゴムゴムの'): text = 'ゴムゴムの、' + text
            text += '！'
            if (text, ult) in done: f.write_bytes(done[(text, ult)].read_bytes()); continue
            master(*synth(text, cast, ult), f, ult); done[(text, ult)] = f
    for n, g in enumerate(GRUNTS):
        f = OUT / 'grunt' / f'{hero}-{n}.mp3'
        if not f.exists(): master(*synth(g, cast, grunt=True), f, False)
    print(hero, flush=True)
