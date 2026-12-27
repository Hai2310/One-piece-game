"""HTTP adapters for all four cloned TTS engines.

Engines:
  - voicevox        (VOICEVOX Engine REST API, default http://127.0.0.1:50121)
  - aivisspeech     (AivisSpeech Engine REST API, default http://127.0.0.1:10101)
  - style_bert_vits2 (Style-Bert-VITS2 server_fastapi.py, default http://127.0.0.1:5000)
  - gpt_sovits      (GPT-SoVITS api_v2.py, default http://127.0.0.1:9880)

All adapters return (mono_float32_audio, sample_rate) from synthesize().
"""
from __future__ import annotations

from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from typing import Any
import json
import numpy as np
import requests
import soundfile as sf


DEFAULT_ENDPOINTS: dict[str, str] = {
    'voicevox': 'http://127.0.0.1:50121',
    'aivisspeech': 'http://127.0.0.1:10101',
    'style_bert_vits2': 'http://127.0.0.1:5000',
    'gpt_sovits': 'http://127.0.0.1:9880',
}

# Acting contours ported and expanded from vv_act.py for VOICEVOX / AivisSpeech audio_query.
MOODS: dict[str, dict[str, Any]] = {
    'hot':    dict(speed=1.18, inton=1.08, rise=.18, hold=(4, .078), shake=.032, drop=.14, draw=1.00, start=.64, tempo_dyn=1.35),
    'cool':   dict(speed=1.12, inton=1.00, rise=.08, hold=(2, .070), shake=.008, drop=.12, draw=1.00, start=.82, tempo_dyn=1.12),
    'proud':  dict(speed=1.03, inton=1.14, rise=.14, hold=(3, .092), shake=.020, drop=.20, draw=1.28, start=.74, tempo_dyn=1.30),
    'brute':  dict(speed=1.01, inton=1.08, rise=.12, hold=(4, .096), shake=.024, drop=.23, draw=1.18, start=.66, tempo_dyn=1.32),
    'bounce': dict(speed=1.17, inton=1.10, rise=.14, hold=(2, .070), shake=.006, drop=-.05, draw=1.00, start=.76, tempo_dyn=1.25),
    'lady':   dict(speed=1.09, inton=1.08, rise=.12, hold=(2, .082), shake=.014, drop=.12, draw=1.06, start=.74, tempo_dyn=1.22),
    'soft':   dict(speed=1.04, inton=1.02, rise=.06, hold=(1, .090), shake=.004, drop=.09, draw=1.12, start=.82, tempo_dyn=1.08),
    'elder':  dict(speed=1.06, inton=1.08, rise=.14, hold=(3, .086), shake=.020, drop=.18, draw=1.20, start=.70, tempo_dyn=1.24),
    'wild':   dict(speed=1.14, inton=1.18, rise=.19, hold=(4, .082), shake=.036, drop=.18, draw=1.16, start=.68, tempo_dyn=1.40),
}

# (force, speed_mult, hold_mult) per line kind
KIND: dict[str, tuple[float, float, float]] = {
    'c': (1.05, 1.04, 1.0),
    'u': (1.28, 1.05, 1.35),
    'go': (0.72, 1.00, 0.8),
    'low': (0.80, 0.96, 0.75),
    'win': (0.65, 1.00, 0.85),
    'n': (0.90, 1.02, 0.75),
    'r': (1.35, 1.00, 1.50),
    'g': (0.85, 1.12, 0.50),
}

LIMIT: dict[str, float] = {
    'c': 0.95, 'u': 1.30, 'go': 1.90, 'low': 1.90, 'win': 1.50, 'g': 0.50, 'n': 1.15, 'r': 1.35,
}


@dataclass
class SynthRequest:
    text: str
    hero_id: str
    mood: str
    kind: str  # c, u, r, n, go, low, win, g
    profile: dict[str, Any]
    ref_audio_path: str | None = None
    ref_text: str | None = None
    ref_lang: str = 'ja'


def _to_mono_f32(raw_wav: bytes) -> tuple[np.ndarray, int]:
    x, sr = sf.read(BytesIO(raw_wav), dtype='float32')
    if x.ndim > 1:
        x = x.mean(axis=1)
    return x.astype(np.float32, copy=False), int(sr)


def shape_accent_query(q: dict[str, Any], mood: str, force: float, hold: float) -> None:
    """Apply anime shout contour, acceleration, held tremolo tail, and release drop."""
    m = MOODS.get(mood, MOODS['cool'])
    phrases = q.get('accent_phrases') or []
    beats = [b for p in phrases for b in (p.get('moras') or [])]
    voiced = [b for b in beats if b.get('pitch')]
    if not voiced:
        return
    base = float(np.mean([b['pitch'] for b in voiced]))
    last_moras = phrases[-1].get('moras') or []
    last = [b for b in last_moras if b.get('pitch')] or voiced[-1:]
    beats[0]['vowel_length'] *= m['draw']
    for i, b in enumerate(beats):
        if b not in last_moras:
            b['vowel_length'] *= 1.0 - 0.13 * i / max(1, len(beats))
    for i, b in enumerate(last):
        b['pitch'] = max(b['pitch'], base) + m['rise'] * force * (i + 1) / len(last)
    end = last_moras[-1]
    if end.get('vowel') in ('N', 'cl', 'pau') or not end.get('pitch'):
        spoken = [b for b in last_moras if b.get('pitch') and b.get('vowel') not in ('N', 'cl', 'pau')]
        if spoken:
            spoken[-1]['vowel_length'] *= 1.25
        return
    n = max(1, round(m['hold'][0] * hold))
    top = end['pitch']
    end['vowel_length'] = max(end['vowel_length'], 0.085)
    for k in range(1, n + 1):
        frac = k / n
        last_moras.append(dict(
            text=end['text'],
            consonant=None,
            consonant_length=None,
            vowel=str(end['vowel']).lower(),
            vowel_length=m['hold'][1] * (1.25 if k == n else 1.0),
            pitch=top + m['shake'] * force * (1.0 if k % 2 else -1.0) - m['drop'] * frac * frac,
        ))


def _format_shout_text(text: str, kind: str) -> str:
    t = text.strip()
    if not t.endswith(('！', '!', '？', '?', '…', '。')):
        t += '！' if kind in ('c', 'u', 'r', 'n', 'g') else ''
    return t


class BaseAdapter:
    name: str

    def __init__(self, base_url: str | None = None, timeout: float = 120.0):
        self.base_url = (base_url or DEFAULT_ENDPOINTS[self.name]).rstrip('/')
        self.timeout = timeout
        self.session = requests.Session()

    def health(self) -> tuple[bool, str]:
        raise NotImplementedError

    def synthesize(self, req: SynthRequest) -> tuple[np.ndarray, int]:
        raise NotImplementedError


class VoicevoxAdapter(BaseAdapter):
    """Adapter for VOICEVOX Engine (/speakers, /audio_query, /synthesis)."""

    name = 'voicevox'

    def health(self) -> tuple[bool, str]:
        try:
            r = self.session.get(f'{self.base_url}/version', timeout=2.5)
            r.raise_for_status()
            return True, f'version={r.text.strip()}'
        except Exception as exc:
            return False, str(exc)

    def list_speakers(self) -> list[dict[str, Any]]:
        r = self.session.get(f'{self.base_url}/speakers', timeout=60.0)
        r.raise_for_status()
        return r.json()

    def _query_and_synth(self, sid: int, req: SynthRequest, pitch: float, pace: float, inton: float,
                          is_aivis: bool = False, tempo_dyn: float | None = None,
                          shape_contour: bool = True) -> tuple[np.ndarray, int]:
        m = MOODS.get(req.mood, MOODS['cool'])
        force, speed_mult, hold_mult = KIND.get(req.kind, KIND['c'])
        text = _format_shout_text(req.text, req.kind)
        qr = self.session.post(
            f'{self.base_url}/audio_query',
            params={'text': text, 'speaker': sid},
            timeout=self.timeout,
        )
        qr.raise_for_status()
        q = qr.json()
        if shape_contour and not is_aivis:
            shape_accent_query(q, req.mood, force, hold_mult)
        elif shape_contour and is_aivis:
            # AivisSpeech (Style-Bert-VITS2) already has rich natural prosody; apply gentler lift
            # so shouts punch harder without sounding stretched/synthetic.
            shape_accent_query(q, req.mood, force * 0.45, hold_mult * 0.45)

        spoken = sum(
            (b.get('consonant_length') or 0.0) + (b.get('vowel_length') or 0.0)
            for p in (q.get('accent_phrases') or [])
            for b in (p.get('moras') or [])
        )
        pauses = sum(
            (p['pause_mora'].get('vowel_length') or 0.0)
            for p in (q.get('accent_phrases') or [])
            if p.get('pause_mora')
        ) * 0.4
        base_tempo = pace if req.kind in ('n', 'r') else (m['speed'] * speed_mult * pace)
        limit = LIMIT.get(req.kind, 1.5)
        tempo = min(1.55, max(base_tempo, (spoken + pauses) / limit)) if spoken > 0 else base_tempo
        q.update(
            speedScale=tempo,
            pitchScale=pitch + (0.03 if req.kind in ('u', 'r') else 0.012),
            intonationScale=min(1.95 if not is_aivis else 1.65, inton * m['inton']),
            volumeScale=1.0,
            prePhonemeLength=0.02,
            postPhonemeLength=0.08 if req.kind in ('u', 'r') else 0.06,
            pauseLengthScale=0.40,
            outputSamplingRate=48000,
            outputStereo=False,
        )
        if is_aivis:
            q['tempoDynamicsScale'] = float(tempo_dyn if tempo_dyn is not None else m['tempo_dyn'])

        sr = self.session.post(
            f'{self.base_url}/synthesis',
            params={'speaker': sid},
            json=q,
            timeout=self.timeout,
        )
        sr.raise_for_status()
        return _to_mono_f32(sr.content)

    def synthesize(self, req: SynthRequest) -> tuple[np.ndarray, int]:
        vv = req.profile.get('voicevox') or {}
        kind_key = 'u' if req.kind == 'r' else req.kind
        sid = int((vv.get('styles') or {}).get(kind_key, vv['speaker_id']))
        return self._query_and_synth(
            sid=sid,
            req=req,
            pitch=float(vv.get('pitch', 0.0)),
            pace=float(vv.get('speed', 1.0)),
            inton=float(vv.get('intonation', 1.25)),
            is_aivis=False,
            shape_contour=bool(vv.get('shape_contour', True)),
        )


class AivisSpeechAdapter(VoicevoxAdapter):
    """Adapter for AivisSpeech Engine (Style-Bert-VITS2 ONNX via VOICEVOX-compatible API).

    Resolves speaker/style IDs dynamically by AivisHub model UUID or speaker name + style name
    so profiles never break when models are installed in a different order.
    """

    name = 'aivisspeech'

    def __init__(self, base_url: str | None = None, timeout: float = 180.0):
        super().__init__(base_url, timeout)
        self._style_cache: dict[tuple[str, str], int] | None = None
        self._model_names: dict[str, str] = {}

    def refresh_speakers(self) -> dict[tuple[str, str], int]:
        speakers = self.list_speakers()
        table: dict[tuple[str, str], int] = {}
        self._model_names = {}
        for sp in speakers:
            sp_name = str(sp.get('name', ''))
            sp_uuid = str(sp.get('speaker_uuid', ''))
            for st in sp.get('styles') or []:
                st_name = str(st.get('name', ''))
                sid = int(st['id'])
                table[(sp_name, st_name)] = sid
                table[(sp_name, st_name.lower())] = sid
                if sp_uuid:
                    table[(sp_uuid, st_name)] = sid
                    table[(sp_uuid, st_name.lower())] = sid
                if st_name in ('ノーマル', '標準', 'デフォルト', 'Standard', 'Neutral', 'のーまる'):
                    table.setdefault((sp_name, '__default__'), sid)
                    if sp_uuid:
                        table.setdefault((sp_uuid, '__default__'), sid)
            self._model_names[sp_name] = sp_uuid
        self._style_cache = table
        return table

    def list_models_summary(self) -> list[dict[str, Any]]:
        speakers = self.list_speakers()
        return [
            {
                'name': sp.get('name'),
                'speaker_uuid': sp.get('speaker_uuid'),
                'styles': [{'id': st['id'], 'name': st['name']} for st in (sp.get('styles') or [])],
            }
            for sp in speakers
        ]

    def resolve_style_id(self, model_name: str, style_name: str) -> int:
        if self._style_cache is None:
            self.refresh_speakers()
        assert self._style_cache is not None
        for key in (
            (model_name, style_name),
            (model_name, style_name.lower()),
            (model_name, '__default__'),
        ):
            if key in self._style_cache:
                return self._style_cache[key]
        # Fallback: first style matching speaker name
        for (sp_name, _), sid in self._style_cache.items():
            if sp_name == model_name:
                return sid
        raise KeyError(
            f'AivisSpeech speaker/style not loaded: speaker={model_name!r}, style={style_name!r}. '
            f'Loaded speakers: {sorted(self._model_names.keys())}'
        )

    def synthesize(self, req: SynthRequest) -> tuple[np.ndarray, int]:
        av = req.profile.get('aivisspeech') or {}
        model_name = str(av['model'])
        kind_key = 'u' if req.kind == 'r' else req.kind
        styles_map = av.get('styles') or {}
        style_name = str(styles_map.get(kind_key, av.get('default_style', 'ノーマル')))
        sid = self.resolve_style_id(model_name, style_name)
        return self._query_and_synth(
            sid=sid,
            req=req,
            pitch=float(av.get('pitch', 0.0)),
            pace=float(av.get('speed', 1.0)),
            inton=float(av.get('intonation', 1.15)),
            is_aivis=True,
            tempo_dyn=av.get('tempo_dynamics'),
            shape_contour=bool(av.get('shape_contour', False)),
        )


class StyleBertVits2Adapter(BaseAdapter):
    """Adapter for Style-Bert-VITS2 server_fastapi.py (/models/info, /voice)."""

    name = 'style_bert_vits2'

    def health(self) -> tuple[bool, str]:
        try:
            r = self.session.get(f'{self.base_url}/status', timeout=2.5)
            r.raise_for_status()
            return True, f'status={r.status_code}'
        except Exception as exc:
            return False, str(exc)

    def synthesize(self, req: SynthRequest) -> tuple[np.ndarray, int]:
        sb = req.profile.get('style_bert_vits2') or {}
        kind_key = 'u' if req.kind == 'r' else req.kind
        style_map = sb.get('styles') or {}
        style_name = str(style_map.get(kind_key, sb.get('style', 'Neutral')))
        style_weight = float((sb.get('style_weights') or {}).get(kind_key, sb.get('style_weight', 1.5)))
        params: dict[str, Any] = {
            'text': _format_shout_text(req.text, req.kind),
            'model_name': sb.get('model_name'),
            'speaker_name': sb.get('speaker_name'),
            'speaker_id': int(sb.get('speaker_id', 0)),
            'sdp_ratio': float(sb.get('sdp_ratio', 0.35)),
            'noise': float(sb.get('noise', 0.6)),
            'noisew': float(sb.get('noisew', 0.8)),
            'length': float(sb.get('length', 0.92 if req.kind in ('c', 'g') else 1.0)),
            'language': 'JP',
            'auto_split': False,
            'style': style_name,
            'style_weight': style_weight,
        }
        if sb.get('assist_text'):
            params['assist_text'] = str(sb['assist_text'])
            params['assist_text_weight'] = float(sb.get('assist_text_weight', 0.7))
        if req.ref_audio_path:
            params['reference_audio_path'] = req.ref_audio_path
        params = {k: v for k, v in params.items() if v is not None}
        r = self.session.post(f'{self.base_url}/voice', params=params, timeout=self.timeout)
        r.raise_for_status()
        return _to_mono_f32(r.content)


class GptSovitsAdapter(BaseAdapter):
    """Adapter for GPT-SoVITS api_v2.py (/tts, /set_gpt_weights, /set_sovits_weights)."""

    name = 'gpt_sovits'

    def __init__(self, base_url: str | None = None, timeout: float = 180.0):
        super().__init__(base_url, timeout)
        self._loaded_gpt: str | None = None
        self._loaded_sovits: str | None = None

    def health(self) -> tuple[bool, str]:
        try:
            r = self.session.get(f'{self.base_url}/openapi.json', timeout=2.5)
            return r.status_code < 500, f'status={r.status_code}'
        except Exception as exc:
            return False, str(exc)

    def _ensure_weights(self, gpt_path: str | None, sovits_path: str | None) -> None:
        if gpt_path and gpt_path != self._loaded_gpt:
            r = self.session.get(f'{self.base_url}/set_gpt_weights', params={'weights_path': gpt_path}, timeout=60)
            r.raise_for_status()
            self._loaded_gpt = gpt_path
        if sovits_path and sovits_path != self._loaded_sovits:
            r = self.session.get(f'{self.base_url}/set_sovits_weights', params={'weights_path': sovits_path}, timeout=60)
            r.raise_for_status()
            self._loaded_sovits = sovits_path

    def synthesize(self, req: SynthRequest) -> tuple[np.ndarray, int]:
        gs = req.profile.get('gpt_sovits') or {}
        ref_path = req.ref_audio_path or gs.get('ref_audio_path')
        if not ref_path:
            raise ValueError(
                f'GPT-SoVITS requires a licensed reference audio WAV for {req.hero_id}. '
                f'Place one at tools/tts/voice_refs/{req.hero_id}/ref.wav (+ ref.txt) or use --prep-ref.'
            )
        p = Path(ref_path)
        if not p.is_file():
            raise FileNotFoundError(f'GPT-SoVITS reference audio not found: {p}')
        self._ensure_weights(gs.get('gpt_weights'), gs.get('sovits_weights'))
        prompt_text = req.ref_text if req.ref_text is not None else gs.get('prompt_text', '')
        speed_factor = float(gs.get('speed_factor', 1.05 if req.kind in ('c', 'g') else 1.0))
        payload: dict[str, Any] = {
            'text': _format_shout_text(req.text, req.kind),
            'text_lang': str(gs.get('text_lang', 'ja')),
            'ref_audio_path': str(p.resolve()),
            'prompt_text': str(prompt_text),
            'prompt_lang': str(req.ref_lang or gs.get('prompt_lang', 'ja')),
            'top_k': int(gs.get('top_k', 15)),
            'top_p': float(gs.get('top_p', 0.95)),
            'temperature': float(gs.get('temperature', 0.9 if req.kind in ('u', 'r') else 0.78)),
            'text_split_method': 'cut0',
            'batch_size': 1,
            'speed_factor': speed_factor,
            'repetition_penalty': float(gs.get('repetition_penalty', 1.35)),
            'media_type': 'wav',
            'streaming_mode': False,
        }
        aux_refs = gs.get('aux_ref_audio_paths') or []
        if aux_refs:
            payload['aux_ref_audio_paths'] = [str(Path(a).resolve()) for a in aux_refs]
        r = self.session.post(f'{self.base_url}/tts', json=payload, timeout=self.timeout)
        r.raise_for_status()
        return _to_mono_f32(r.content)


def build_adapter(engine: str, endpoints: dict[str, str] | None = None) -> BaseAdapter:
    urls = {**DEFAULT_ENDPOINTS, **(endpoints or {})}
    if engine == 'voicevox':
        return VoicevoxAdapter(urls['voicevox'])
    if engine == 'aivisspeech':
        return AivisSpeechAdapter(urls['aivisspeech'])
    if engine == 'style_bert_vits2':
        return StyleBertVits2Adapter(urls['style_bert_vits2'])
    if engine == 'gpt_sovits':
        return GptSovitsAdapter(urls['gpt_sovits'])
    raise ValueError(f'Unknown TTS engine: {engine!r}')


def load_ref_sample(hero_id: str, refs_dir: Path) -> tuple[str | None, str | None, str]:
    """Look for optional user-supplied licensed sample: <refs_dir>/<hero_id>/ref.wav + ref.txt."""
    folder = refs_dir / hero_id
    wav = folder / 'ref.wav'
    if not wav.is_file():
        return None, None, 'ja'
    txt_file = folder / 'ref.txt'
    meta_file = folder / 'meta.json'
    prompt_text = txt_file.read_text(encoding='utf-8').strip() if txt_file.is_file() else ''
    lang = 'ja'
    if meta_file.is_file():
        try:
            meta = json.loads(meta_file.read_text(encoding='utf-8'))
            lang = str(meta.get('lang', 'ja'))
            prompt_text = prompt_text or str(meta.get('prompt_text', ''))
        except Exception:
            pass
    return str(wav), prompt_text, lang
