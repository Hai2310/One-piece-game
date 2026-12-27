"""Unified 4-Engine Anime Voice Studio CLI for Grand Line Battle.

Supports:
  - AivisSpeech Engine (port 10101) — expressive Style-Bert-VITS2 ONNX models with Shout/Anger/Heavy styles
  - VOICEVOX Engine    (port 50121) — 27+ licensed Japanese character voices with mora contour acting
  - Style-Bert-VITS2   (port 5000)  — emotion-weight control & custom trained JP-Extra voices
  - GPT-SoVITS         (port 9880)  — custom voices from user-supplied licensed reference WAV clips

Examples:
  tools/tts/.venv/bin/python scripts/audio/voice_studio/studio.py --status
  tools/tts/.venv/bin/python scripts/audio/voice_studio/studio.py --engine aivisspeech --hero kaido luffy --out public/assets/audio/act_v2/ja
  tools/tts/.venv/bin/python scripts/audio/voice_studio/studio.py --engine auto --out public/assets/audio/act_v2/ja --only-missing
  tools/tts/.venv/bin/python scripts/audio/voice_studio/studio.py --prep-ref luffy my_recording.wav "いくぞォ！"
  tools/tts/.venv/bin/python scripts/audio/voice_studio/studio.py --export-credits
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from collections import defaultdict
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[3]
SCRIPTS_AUDIO = ROOT / 'scripts' / 'audio'
PROFILES_PATH = Path(__file__).resolve().with_name('hero_voice_profiles.json')
REFS_DIR = ROOT / 'tools' / 'tts' / 'voice_refs'
MODELS_DIR = ROOT / 'tools' / 'tts' / 'engines' / 'aivis_models'

sys.path.insert(0, str(SCRIPTS_AUDIO))
sys.path.insert(0, str(Path(__file__).resolve().parent))

from cries import CRIES  # noqa: E402
from engines import (  # noqa: E402
    DEFAULT_ENDPOINTS,
    MOODS,
    SynthRequest,
    build_adapter,
    load_ref_sample,
)
from mastering import master_to_mp3  # noqa: E402

GRUNTS: dict[str, list[str]] = {
    'hot':    ['ハァッ', 'オラッ', 'ウラッ', 'ヤァッ', 'ドリャアッ', 'ウオォッ'],
    'cool':   ['フッ', 'ハッ', 'シッ', 'セッ', 'ハァッ', 'ゼァッ'],
    'proud':  ['フンッ', 'ハッ', 'ソラッ', 'ホレッ', 'ハハァッ', 'ヌゥンッ'],
    'brute':  ['ヌンッ', 'フンッ', 'グオッ', 'ガァッ', 'ヌオォッ', 'ウガァッ'],
    'bounce': ['エイッ', 'ヤッ', 'トウッ', 'ソレッ', 'エーイッ', 'ヤァーッ'],
    'lady':   ['ハッ', 'ヤッ', 'エイッ', 'ソコッ', 'ハァッ', 'セェイッ'],
    'soft':   ['ハッ', 'フッ', 'ソッ', 'ヤッ', 'ハァッ', 'フゥンッ'],
    'elder':  ['ムンッ', 'ハッ', 'セイッ', 'ホッ', 'ドリャッ', 'カァッ'],
    'wild':   ['ギャハッ', 'オラァッ', 'ケッ', 'ソラァッ', 'ブッ飛ばす', 'ウオラァッ'],
}


def load_profiles() -> dict[str, Any]:
    return json.loads(PROFILES_PATH.read_text(encoding='utf-8'))


def load_table(name: str) -> dict[str, list[str]]:
    rows = (
        row.split()
        for row in (SCRIPTS_AUDIO / f'{name}.txt').read_text(encoding='utf-8').splitlines()
        if row.strip()
    )
    return {k: v for k, *v in rows}


def skill_name_jobs(hero: str, calls: dict[str, list[str]], directions: dict[str, list[str]]) -> list[tuple[str, str, str]]:
    moves = calls[hero][2:]
    out: list[tuple[str, str, str]] = []
    for form in range(len(moves) // 3):
        dirs = directions[hero]
        if len(dirs) > 4:
            dirs = dirs[4 * form:4 * form + 4]
        for key, text in zip('qerabcd', moves[3 * form:3 * form + 3] + dirs, strict=True):
            if hero.startswith('luffy') and not text.startswith('ゴムゴムの'):
                text = 'ゴムゴムの、' + text
            out.append((f'{hero}-{form}-{key}', 'r' if key == 'r' else 'n', text))
    return out


def hero_jobs(hero: str, mood: str, calls: dict[str, list[str]], directions: dict[str, list[str]]) -> list[tuple[str, str, str]]:
    base_mood, cries, leads, go, low, win = CRIES[hero]
    grunt_mood = mood if mood in GRUNTS else base_mood
    jobs: list[tuple[str, str, str]] = [(f'cry/{hero}-c{i}', 'c', t) for i, t in enumerate(cries)]
    jobs += [(f'cry/{hero}-u{i}', 'u', t) for i, t in enumerate(leads)]
    jobs += [(f'cry/{hero}-{k}', k, t) for k, t in (('go', go), ('low', low), ('win', win))]
    jobs += [(f'cry/{hero}-g{i}', 'g', t) for i, t in enumerate(GRUNTS[grunt_mood])]
    jobs += skill_name_jobs(hero, calls, directions)
    return jobs


def cmd_status(endpoints: dict[str, str], data: dict[str, Any]) -> None:
    print('=== 4-Engine Voice Studio Status ===')
    for eng in ('aivisspeech', 'voicevox', 'style_bert_vits2', 'gpt_sovits'):
        ad = build_adapter(eng, endpoints)
        ok, info = ad.health()
        mark = 'ONLINE ' if ok else 'OFFLINE'
        print(f'  [{mark}] {eng:18s} {ad.base_url:28s} {info}')
        if ok and eng == 'aivisspeech':
            try:
                models = ad.list_models_summary()  # type: ignore[attr-defined]
                print(f'           Loaded speakers ({len(models)}): ' + ', '.join(
                    f"{m['name']}({len(m['styles'])})" for m in models[:12]
                ) + (' ...' if len(models) > 12 else ''))
            except Exception as exc:
                print(f'           (could not list speakers: {exc})')
    aivmx = sorted(MODELS_DIR.glob('*.aivmx')) if MODELS_DIR.is_dir() else []
    print(f'  Local AIVMX models ({len(aivmx)}): {[p.name for p in aivmx]}')
    refs = sorted(p.parent.name for p in REFS_DIR.glob('*/ref.wav')) if REFS_DIR.is_dir() else []
    print(f'  Custom GPT-SoVITS/SBV2 ref samples ({len(refs)}): {refs}')
    print(f'  Hero profiles defined: {len(data["heroes"])}')


def cmd_prep_ref(hero: str, input_path: str, transcript: str, lang: str) -> None:
    src = Path(input_path)
    if not src.is_file():
        raise FileNotFoundError(f'Input audio not found: {src}')
    dst_dir = REFS_DIR / hero
    dst_dir.mkdir(parents=True, exist_ok=True)
    dst_wav = dst_dir / 'ref.wav'
    # Trim silence, highpass 75 Hz, resample to 32 kHz mono 16-bit PCM (clean for GPT-SoVITS & SBV2), cap to 10s
    af = 'highpass=f=75,silenceremove=start_periods=1:start_threshold=-40dB:stop_periods=-1:stop_threshold=-40dB,loudnorm=I=-16:TP=-1.5:LRA=7'
    subprocess.run(
        ['ffmpeg', '-loglevel', 'error', '-y', '-i', str(src), '-t', '10', '-af', af,
         '-ar', '32000', '-ac', '1', '-c:a', 'pcm_s16le', str(dst_wav)],
        check=True,
    )
    (dst_dir / 'ref.txt').write_text(transcript.strip() + '\n', encoding='utf-8')
    (dst_dir / 'meta.json').write_text(json.dumps({'hero': hero, 'lang': lang, 'prompt_text': transcript.strip()}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f'Prepared reference sample: {dst_wav} (text: {transcript})')


def cmd_export_credits(data: dict[str, Any], engine_filter: str | None) -> None:
    seen: list[str] = []
    heroes = data['heroes']
    models_meta = data.get('aivis_models', {})
    used_aivis = set()
    used_vv = set()
    for _, prof in heroes.items():
        prim = engine_filter or prof.get('engine', 'aivisspeech')
        if prim == 'aivisspeech' and 'aivisspeech' in prof:
            used_aivis.add(prof['aivisspeech']['model'])
        if prim == 'voicevox' and 'voicevox' in prof:
            used_vv.add(prof['voicevox'].get('credit', ''))
    for m_name in sorted(used_aivis):
        info = models_meta.get(m_name, {})
        credit = info.get('credit') or f'AivisSpeech:{m_name}'
        seen.append(credit)
    for c in sorted(used_vv):
        if c:
            seen.append(c)
    print(' · '.join(seen))


def pick_engine(requested: str, hero_id: str, prof: dict[str, Any], live: dict[str, bool], refs_dir: Path) -> str:
    ref_wav, _, _ = load_ref_sample(hero_id, refs_dir)
    if requested != 'auto':
        if requested == 'gpt_sovits' and not ref_wav and not (prof.get('gpt_sovits') or {}).get('ref_audio_path'):
            raise ValueError(f'No reference WAV for {hero_id}. Use --prep-ref {hero_id} <wav> "<text>" first.')
        return requested
    # Auto priority: user custom sample (GPT-SoVITS) > hero's preferred engine > fallback list
    if ref_wav and live.get('gpt_sovits'):
        return 'gpt_sovits'
    candidates = [prof.get('engine', 'aivisspeech')] + list(prof.get('fallbacks') or ['aivisspeech', 'voicevox', 'style_bert_vits2'])
    for c in candidates:
        if c == 'gpt_sovits' and not ref_wav and not (prof.get('gpt_sovits') or {}).get('ref_audio_path'):
            continue
        if live.get(c) and c in prof:
            return c
    raise RuntimeError(f'No online TTS engine available for {hero_id}. Live engines: {live}')


def cmd_generate(args: argparse.Namespace, data: dict[str, Any], endpoints: dict[str, str]) -> None:
    out_dir = Path(args.out)
    (out_dir / 'cry').mkdir(parents=True, exist_ok=True)
    calls, directions = load_table('calls'), load_table('directions')
    heroes_map = data['heroes']
    selected = args.hero or list(heroes_map.keys())
    unknown = [h for h in selected if h not in heroes_map]
    if unknown:
        raise ValueError(f'Unknown hero IDs: {unknown}')

    adapters = {e: build_adapter(e, endpoints) for e in ('aivisspeech', 'voicevox', 'style_bert_vits2', 'gpt_sovits')}
    live: dict[str, bool] = {}
    if not args.dry_run:
        if args.engine == 'auto':
            for e, ad in adapters.items():
                ok, _ = ad.health()
                live[e] = ok
        else:
            ok, info = adapters[args.engine].health()
            if not ok:
                raise RuntimeError(f'Engine {args.engine} is offline at {adapters[args.engine].base_url}: {info}')
            live[args.engine] = True

    # Group by AivisSpeech model name to minimize model thrashing on low-RAM machines.
    if args.engine == 'aivisspeech' or (args.engine == 'auto' and live.get('aivisspeech')):
        groups: dict[str, list[str]] = defaultdict(list)
        for h in selected:
            m = (heroes_map[h].get('aivisspeech') or {}).get('model', '_other')
            groups[m].append(h)
        selected = [h for m in sorted(groups) for h in groups[m]]

    manifest_path = out_dir.parent / 'voice_manifest.json'
    manifest: dict[str, Any] = {}
    if manifest_path.is_file():
        try:
            manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
        except Exception:
            manifest = {}
    manifest.setdefault('heroes', {})

    t_start = time.time()
    total_written = 0
    total_skipped = 0

    for hero in selected:
        prof = heroes_map[hero]
        mood = str(prof.get('mood', CRIES[hero][0]))
        jobs = hero_jobs(hero, mood, calls, directions)
        if args.only_kinds:
            allowed = set(args.only_kinds)
            jobs = [j for j in jobs if j[1] in allowed]
        if args.dry_run:
            eng = args.engine if args.engine != 'auto' else prof.get('engine', 'aivisspeech')
            av_m = (prof.get('aivisspeech') or {}).get('model', '-')
            vv_s = (prof.get('voicevox') or {}).get('speaker_id', '-')
            print(f'[DRY] {hero:20s} mood={mood:6s} engine={eng:12s} aivis={av_m:12s} vv={str(vv_s):3s} lines={len(jobs)}')
            continue

        eng = pick_engine(args.engine, hero, prof, live, REFS_DIR)
        adapter = adapters[eng]
        ref_wav, ref_text, ref_lang = load_ref_sample(hero, REFS_DIR)
        done_cache: dict[tuple[str, str], Path] = {}
        hero_sec = 0.0
        hero_written = 0
        hero_skipped = 0
        mood_start = MOODS.get(mood, MOODS['cool'])['start']
        dsp = prof.get('dsp') or {}

        for name, kind, text in jobs:
            path = out_dir / f'{name}.mp3'
            if path.exists() and not args.overwrite:
                hero_skipped += 1
                continue
            cache_key = (kind, text)
            if cache_key in done_cache:
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(done_cache[cache_key].read_bytes())
                hero_written += 1
                continue
            # AivisSpeech quirk: 'bu' / short noise-only grunts can confuse punctuation
            req = SynthRequest(
                text=text,
                hero_id=hero,
                mood=mood,
                kind=kind,
                profile=prof,
                ref_audio_path=ref_wav,
                ref_text=ref_text,
                ref_lang=ref_lang,
            )
            x, sr = adapter.synthesize(req)
            dur = master_to_mp3(
                x,
                sr,
                path,
                kind=kind,
                mood_start=mood_start,
                dsp=dsp,
                bitrate=args.bitrate,
            )
            done_cache[cache_key] = path
            hero_sec += dur
            hero_written += 1

        total_written += hero_written
        total_skipped += hero_skipped
        manifest['heroes'][hero] = {
            'engine': eng,
            'mood': mood,
            'aivis_model': (prof.get('aivisspeech') or {}).get('model') if eng == 'aivisspeech' else None,
            'voicevox_speaker': (prof.get('voicevox') or {}).get('speaker_id') if eng == 'voicevox' else None,
            'written': hero_written,
            'skipped': hero_skipped,
            'duration_sec': round(hero_sec, 2),
        }
        manifest['updated_at'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
        print(
            f'[{eng}] {hero:18s} ({mood:6s}): +{hero_written} lines, {hero_skipped} kept, {hero_sec:.1f}s audio',
            flush=True,
        )

    if not args.dry_run:
        print(f'Done in {time.time() - t_start:.1f}s: {total_written} written, {total_skipped} skipped -> {out_dir}')


def main() -> None:
    p = argparse.ArgumentParser(description='Unified 4-Engine Anime Voice Studio')
    p.add_argument('--status', action='store_true', help='Ping all 4 TTS engines and list local assets')
    p.add_argument('--export-credits', action='store_true', help='Print Settings credit string for hero profiles')
    p.add_argument('--prep-ref', nargs=3, metavar=('HERO', 'INPUT_AUDIO', 'TRANSCRIPT'), help='Prepare a 3-10s clean reference WAV for GPT-SoVITS / SBV2')
    p.add_argument('--ref-lang', default='ja', help='Language code for --prep-ref (default: ja)')
    p.add_argument('--engine', default='auto', choices=['auto', 'aivisspeech', 'voicevox', 'style_bert_vits2', 'gpt_sovits'])
    p.add_argument('--hero', nargs='*', help='Optional list of hero IDs (default: all 43)')
    p.add_argument('--only-kinds', nargs='*', choices=['c', 'u', 'r', 'n', 'go', 'low', 'win', 'g'])
    p.add_argument('--out', default=str(ROOT / 'public' / 'assets' / 'audio' / 'act_v2' / 'ja'))
    p.add_argument('--bitrate', default='128k')
    p.add_argument('--overwrite', action='store_true', help='Overwrite existing MP3s')
    p.add_argument('--dry-run', action='store_true', help='Show synthesis plan without calling engines')
    p.add_argument('--aivis-url', default=DEFAULT_ENDPOINTS['aivisspeech'])
    p.add_argument('--vv-url', default=DEFAULT_ENDPOINTS['voicevox'])
    p.add_argument('--sbv2-url', default=DEFAULT_ENDPOINTS['style_bert_vits2'])
    p.add_argument('--gsv-url', default=DEFAULT_ENDPOINTS['gpt_sovits'])
    args = p.parse_args()

    endpoints = {
        'aivisspeech': args.aivis_url,
        'voicevox': args.vv_url,
        'style_bert_vits2': args.sbv2_url,
        'gpt_sovits': args.gsv_url,
    }
    data = load_profiles()

    if args.status:
        cmd_status(endpoints, data)
    elif args.export_credits:
        cmd_export_credits(data, None if args.engine == 'auto' else args.engine)
    elif args.prep_ref:
        cmd_prep_ref(args.prep_ref[0], args.prep_ref[1], args.prep_ref[2], args.ref_lang)
    else:
        cmd_generate(args, data, endpoints)


if __name__ == '__main__':
    main()
