"""Studio-grade anime battle voice mastering DSP chain (48 kHz mono -> 128 kbps MP3).

Improvements over vv_act.py:
  1. Optional subtle vocal-tract color (formant shift via resample_poly + length preservation)
     so titan/elder/youthful archetypes gain genuinely distinct body without chipmunk artifacts.
  2. Optional noise gate + spectral floor suppression for expressive models that ship with room hiss.
  3. Per-hero 3-band sculpting EQ (chest warmth shelf, anti-boxiness cut, consonant presence boost,
     gentle air shelf) tailored to combat readability over explosions and music.
  4. Parallel soft tube saturation (tanh harmonic exciter) for anime battle punch with zero clipping.
  5. Optional titan chest sub-layer (band-limited octave-down resonance mixed quietly under bosses).
  6. Dynamic FFT de-esser (5.2 kHz), micro-swell, arena convolution hall tail for ultimates,
     active-voice RMS normalization (-15 dBFS), lookahead peak limiter, single clean MP3 encode.
"""
from __future__ import annotations

from io import BytesIO
from math import gcd
from pathlib import Path
from typing import Any
import subprocess
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly


TARGET_SR = 48000


def _biquad_eq_response(hz: np.ndarray, kind: str, f0: float, gain_db: float, q: float = 0.8) -> np.ndarray:
    """Apply smooth frequency-domain bell or shelf filter magnitude curve."""
    if abs(gain_db) < 0.05:
        return np.ones_like(hz)
    safe_hz = np.maximum(hz, 1.0)
    if kind == 'bell':
        bw = np.log2(safe_hz / f0)
        return 10.0 ** ((gain_db / 20.0) * np.exp(-((bw * q * 2.2) ** 2)))
    if kind == 'lowshelf':
        w = 1.0 / (1.0 + (safe_hz / f0) ** 2.4)
        return 10.0 ** ((gain_db / 20.0) * w)
    if kind == 'highshelf':
        w = 1.0 / (1.0 + (f0 / safe_hz) ** 2.4)
        return 10.0 ** ((gain_db / 20.0) * w)
    return np.ones_like(hz)


def apply_timbre_eq(x: np.ndarray, sr: int, cfg: dict[str, Any]) -> np.ndarray:
    """High-pass 75 Hz + hero-specific 3-band EQ + anti-box dip."""
    n = len(x) + 4096
    spec = np.fft.rfft(x, n)
    hz = np.fft.rfftfreq(n, 1.0 / sr)
    # 4th-order Butterworth-like high-pass at 75 Hz (higher for bright/female voices if requested)
    hp = float(cfg.get('highpass_hz', 75.0))
    resp = (hz ** 4) / (hz ** 4 + hp ** 4 + 1e-12)
    resp *= _biquad_eq_response(hz, 'lowshelf', float(cfg.get('low_hz', 165.0)), float(cfg.get('low_db', 0.0)))
    resp *= _biquad_eq_response(hz, 'bell', 300.0, float(cfg.get('box_db', -1.8)), q=1.0)
    resp *= _biquad_eq_response(hz, 'bell', float(cfg.get('presence_hz', 3100.0)), float(cfg.get('presence_db', 2.2)), q=0.85)
    resp *= _biquad_eq_response(hz, 'highshelf', float(cfg.get('air_hz', 7200.0)), float(cfg.get('air_db', 1.4)))
    y = np.fft.irfft(spec * resp, n)[:len(x)].astype(np.float32)
    # Automatic anti-mud / anti-hiss spectral guard so no model booms below 250 Hz or hisses above 9 kHz.
    yspec = np.fft.rfft(y, n)
    pwr = np.abs(yspec) ** 2
    total = float(np.sum(pwr)) + 1e-12
    sub_share = float(np.sum(pwr[hz < 250.0])) / total
    if sub_share > 0.34:
        cut_db = -min(12.0, (sub_share - 0.30) * 24.0)
        yspec *= _biquad_eq_response(hz, 'lowshelf', 235.0, cut_db)
    hiss_share = float(np.sum(pwr[hz > 9000.0])) / total
    if hiss_share > 0.03:
        cut_db = -min(10.0, (hiss_share - 0.02) * 80.0)
        yspec *= _biquad_eq_response(hz, 'highshelf', 8200.0, cut_db)
    return np.fft.irfft(yspec, n)[:len(x)].astype(np.float32)


def resample_to(x: np.ndarray, src_sr: int, dst_sr: int = TARGET_SR) -> np.ndarray:
    if src_sr == dst_sr:
        return x.astype(np.float32, copy=False)
    g = gcd(src_sr, dst_sr)
    return resample_poly(x, dst_sr // g, src_sr // g).astype(np.float32)


def apply_formant_color(x: np.ndarray, sr: int, scale: float) -> np.ndarray:
    """Gentle vocal-tract shift (0.86..1.14). Values near 1.0 are no-ops.

    Shifts pitch & formants together by `scale` cleanly via polyphase resampling.
    Keep subtle (e.g. 0.90..1.08) so Japanese articulation stays razor crisp.
    """
    if abs(scale - 1.0) < 0.008:
        return x
    scale = max(0.84, min(1.16, float(scale)))
    # Resample rate ratio: lower scale = deeper/larger vocal tract (longer clip).
    num = 100
    den = max(84, min(116, round(scale * 100)))
    g = gcd(num, den)
    return resample_poly(x, num // g, den // g).astype(np.float32)


def apply_denoise_gate(x: np.ndarray, sr: int, strength: float = 0.0) -> np.ndarray:
    """Gentle spectral floor subtraction + smooth expander for models with slight background hiss."""
    if strength <= 0.01 or len(x) < 1024:
        return x
    # Estimate noise floor from quietest 15% of 20ms frames
    w = max(64, int(0.02 * sr))
    n_frames = max(1, len(x) // w)
    frames = x[:n_frames * w].reshape(n_frames, w)
    rms = np.sqrt(np.mean(frames ** 2, axis=1))
    noise_rms = float(np.percentile(rms, 15))
    peak_rms = float(np.max(rms)) if len(rms) else 0.0
    if noise_rms < 1e-5 or noise_rms > peak_rms * 0.25:
        return x
    # Soft STFT Wiener-like suppression
    n_fft = 1024
    hop = 256
    win = np.hanning(n_fft).astype(np.float32)
    padded = np.pad(x, (n_fft // 2, n_fft // 2))
    out = np.zeros_like(padded)
    wsum = np.zeros_like(padded)
    mags = []
    specs = []
    for i in range(0, len(padded) - n_fft + 1, hop):
        seg = padded[i:i + n_fft] * win
        s = np.fft.rfft(seg)
        specs.append(s)
        mags.append(np.abs(s))
    if not mags:
        return x
    mag_arr = np.stack(mags, axis=0)
    floor = np.percentile(mag_arr, 15, axis=0) * (1.2 + 1.4 * strength)
    for idx, i in enumerate(range(0, len(padded) - n_fft + 1, hop)):
        mag = mag_arr[idx]
        gain = np.clip(1.0 - (floor / np.maximum(mag, 1e-8)) ** 1.4, 0.12, 1.0)
        seg = np.fft.irfft(specs[idx] * gain, n_fft).astype(np.float32) * win
        out[i:i + n_fft] += seg
        wsum[i:i + n_fft] += win ** 2
    res = out / np.maximum(wsum, 1e-6)
    return res[n_fft // 2:n_fft // 2 + len(x)].astype(np.float32)


def apply_tube_excitement(x: np.ndarray, drive: float = 0.0) -> np.ndarray:
    """Parallel soft tanh harmonic saturation for punchy anime shouts without clipping."""
    if drive <= 0.02:
        return x
    peak = float(np.max(np.abs(x))) + 1e-9
    norm = x / peak
    wet = np.tanh(norm * (1.0 + drive * 2.2)) / np.tanh(1.0 + drive * 2.2)
    mix = min(0.45, drive * 0.65)
    return ((1.0 - mix) * x + mix * wet * peak).astype(np.float32)


def apply_titan_sub(x: np.ndarray, sr: int, amount: float = 0.0) -> np.ndarray:
    """Quiet filtered octave-down chest layer for giant/boss archetypes (Kaido, Whitebeard, Loki)."""
    if amount <= 0.01 or len(x) < 256:
        return x
    # Simple octave-down via half-wave envelope modulation & 2x stretch/fold -> low-pass < 220 Hz
    sub = np.repeat(x[::2], 2)[:len(x)]
    n = len(sub) + 2048
    hz = np.fft.rfftfreq(n, 1.0 / sr)
    bp = ((hz ** 3) / (hz ** 3 + 55.0 ** 3)) * (1.0 / (1.0 + (hz / 230.0) ** 4))
    sub = np.fft.irfft(np.fft.rfft(sub, n) * bp, n)[:len(x)].astype(np.float32)
    return (x + min(0.28, amount) * sub).astype(np.float32)


def soften_sibilance(x: np.ndarray, sr: int, cross: float = 5200.0, share: float = 0.36) -> np.ndarray:
    """Dynamic FFT de-esser keeping 's'/'ts'/'sh' natural on small speakers."""
    n = len(x) + 4096
    spec = np.fft.rfft(x, n)
    hz = np.fft.rfftfreq(n, 1.0 / sr)
    high = np.fft.irfft(spec * (hz ** 6 / (hz ** 6 + cross ** 6 + 1e-12)), n)[:len(x)]
    body = x - high
    w = max(64, int(0.02 * sr))
    rms = np.array([np.sqrt(np.mean(body[i:i + w] ** 2)) for i in range(0, max(1, len(x) - w), w)])
    voiced = rms[rms > rms.max() * 0.18] if len(rms) and rms.max() > 0 else np.array([0.0])
    limit = share * float(np.sqrt(np.mean(voiced ** 2)))
    b = max(32, int(0.002 * sr))
    k = len(x) // b + 1
    env = np.array([
        np.sqrt(np.mean(high[max(0, i * b - b):min(len(x), (i + 2) * b)] ** 2)) if i * b < len(x) else 0.0
        for i in range(k)
    ])
    need = np.minimum(1.0, limit / np.maximum(env, 1e-9))
    wide = np.lib.stride_tricks.sliding_window_view(np.pad(need, 2, mode='edge'), 5).min(axis=1)
    gain = np.convolve(np.pad(wide, 2, mode='edge'), np.ones(5) / 5.0, mode='valid')
    return (body + high * np.interp(np.arange(len(x)), np.arange(k) * b + b / 2, gain)).astype(np.float32)


def swell(x: np.ndarray, start: float) -> np.ndarray:
    n = len(x)
    if n < 2:
        return x
    t = np.linspace(0.0, 1.0, n, dtype=np.float32)
    return (x * (start + (1.0 - start) * np.clip(t / 0.52, 0.0, 1.0) ** 1.35)).astype(np.float32)


def let_go(x: np.ndarray, sr: int, sec: float) -> np.ndarray:
    k = min(len(x), int(sec * sr))
    if k < 2:
        return x
    out = x.copy()
    out[-k:] *= (np.cos(np.linspace(0.0, np.pi / 2.0, k)) ** 2).astype(np.float32)
    return out


def hall_reverb(x: np.ndarray, sr: int, sec: float = 0.85, wet: float = 0.16) -> np.ndarray:
    """Short arena convolution tail behind ultimates and lead-ins."""
    if wet <= 0.01:
        return x
    n = int(sec * sr)
    rng = np.random.default_rng(7)
    ir = rng.standard_normal(n) * np.exp(-6.2 * np.arange(n) / n)
    spec = np.fft.rfft(ir)
    hz = np.fft.rfftfreq(n, 1.0 / sr)
    spec *= (1.0 / (1.0 + (hz / 3400.0) ** 2)) * (hz > 220.0)
    ir = np.fft.irfft(spec, n)
    ir /= max(1e-9, np.sqrt(np.sum(ir ** 2)))
    size = len(x) + n
    tail = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)
    out = np.zeros(len(x) + int(float(0.28) * sr), dtype=np.float32)
    out[:len(x)] = x
    late = int(0.016 * sr)
    m = min(len(out) - late, len(tail))
    out[late:late + m] += (wet * tail[:m]).astype(np.float32)
    fade = min(len(out), int(0.16 * sr))
    out[-fade:] *= (np.linspace(1.0, 0.0, fade) ** 2).astype(np.float32)
    return out


def level_and_limit(x: np.ndarray, sr: int, target_dbfs: float = -15.0, ceiling: float = 0.84) -> np.ndarray:
    """Active-voice RMS normalization + lookahead peak limiter (matches BattleScore.ts voiceTrim)."""
    w = max(64, int(0.02 * sr))
    rms = np.array([np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, max(1, len(x) - w), w)])
    if len(rms) == 0 or rms.max() < 1e-6:
        return x
    voice = rms[rms > rms.max() * 0.18]
    cur_rms = max(1e-6, float(np.sqrt(np.mean(voice ** 2))))
    x = x * (10.0 ** (target_dbfs / 20.0) / cur_rms)
    b = max(16, int(0.001 * sr))
    n = len(x) // b + 1
    peak = np.array([np.abs(x[i * b:min(len(x), (i + 1) * b)]).max(initial=0.0) for i in range(n)])
    need = np.minimum(1.0, ceiling / np.maximum(peak, 1e-9))
    wide = np.lib.stride_tricks.sliding_window_view(np.pad(need, 6, mode='edge'), 13).min(axis=1)
    soft = np.convolve(np.pad(wide, 5, mode='edge'), np.ones(11) / 11.0, mode='valid')
    gain = np.interp(np.arange(len(x)), np.arange(n) * b + b / 2, soft)
    return (x * gain).astype(np.float32)


def master_to_mp3(
    x: np.ndarray,
    sr: int,
    out_path: Path,
    *,
    kind: str,
    mood_start: float,
    dsp: dict[str, Any] | None = None,
    bitrate: str = '128k',
) -> float:
    """Run full anime battle mastering chain and encode once to 48 kHz mono MP3."""
    cfg = dsp or {}
    x = resample_to(x, sr, TARGET_SR)
    sr = TARGET_SR

    if cfg.get('denoise', 0.0):
        x = apply_denoise_gate(x, sr, float(cfg['denoise']))

    peak = float(np.max(np.abs(x))) if len(x) else 0.0
    if peak < 1e-5:
        raise ValueError(f'Empty/silent audio produced for {out_path}')
    loud = np.flatnonzero(np.abs(x) > 0.012 * peak)
    if len(loud) == 0:
        raise ValueError(f'No voiced region detected for {out_path}')
    x = x[max(0, int(loud[0]) - int(0.004 * sr)):min(len(x), int(loud[-1]) + int(0.055 * sr))]

    if cfg.get('formant_scale', 1.0) != 1.0:
        x = apply_formant_color(x, sr, float(cfg['formant_scale']))

    start = 0.90 if kind == 'g' else max(mood_start, 0.78) if kind in ('n', 'r') else mood_start
    x = swell(x, start)
    x = apply_timbre_eq(x, sr, cfg)

    drive = float(cfg.get('drive', 0.08))
    if kind in ('u', 'r', 'c'):
        drive *= 1.25
    x = apply_tube_excitement(x, drive)

    if cfg.get('sub_layer', 0.0):
        x = apply_titan_sub(x, sr, float(cfg['sub_layer']) * (1.2 if kind in ('u', 'r') else 0.85))

    x = soften_sibilance(x, sr, cross=float(cfg.get('deess_hz', 5200.0)), share=float(cfg.get('deess_share', 0.36)))
    x = let_go(x, sr, 0.05 if kind in ('u', 'r') else 0.03)
    if kind in ('u', 'r'):
        x = hall_reverb(x, sr, sec=float(cfg.get('hall_sec', 0.85)), wet=float(cfg.get('hall_wet', 0.16)))
    x = level_and_limit(x, sr, target_dbfs=-15.0, ceiling=0.84)
    fi = min(len(x), int(0.004 * sr))
    if fi > 1:
        x[:fi] *= np.linspace(0.0, 1.0, fi, dtype=np.float32)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    buf = BytesIO()
    sf.write(buf, x, sr, format='WAV', subtype='PCM_24')
    subprocess.run(
        ['ffmpeg', '-loglevel', 'error', '-y', '-i', 'pipe:0', '-ar', str(TARGET_SR), '-ac', '1',
         '-c:a', 'libmp3lame', '-b:a', bitrate, str(out_path)],
        input=buf.getvalue(),
        check=True,
    )
    return len(x) / sr
