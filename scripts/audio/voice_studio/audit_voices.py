"""Objective audio quality audit for hero voice banks (RMS, peak, clipping, duration, spectral centroid)."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
import numpy as np
import soundfile as sf


def measure(path: Path) -> dict[str, float]:
    x, sr = sf.read(str(path), dtype='float32')
    if x.ndim > 1:
        x = x.mean(axis=1)
    peak = float(np.max(np.abs(x))) if len(x) else 0.0
    clips = int(np.sum(np.abs(x) >= 0.99))
    w = max(1, int(0.02 * sr))
    rms_frames = np.array([np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, max(1, len(x) - w), w)])
    voiced = rms_frames[rms_frames > rms_frames.max() * 0.18] if len(rms_frames) and rms_frames.max() > 0 else np.array([1e-9])
    active_rms = float(np.sqrt(np.mean(voiced ** 2)))
    rms_db = 20.0 * np.log10(max(1e-9, active_rms))
    peak_db = 20.0 * np.log10(max(1e-9, peak))
    spec = np.abs(np.fft.rfft(x))
    pwr = spec ** 2
    hz = np.fft.rfftfreq(len(x), 1.0 / sr)
    tot = float(np.sum(pwr)) + 1e-12
    centroid = float(np.sum(hz * spec) / max(1e-9, np.sum(spec)))
    return {
        'dur': len(x) / sr,
        'sr': float(sr),
        'rms_db': rms_db,
        'peak_db': peak_db,
        'crest_db': peak_db - rms_db,
        'clips': float(clips),
        'centroid_hz': centroid,
        'b_sub_pct': 100.0 * float(np.sum(pwr[hz < 250.0])) / tot,
        'b_mid_pct': 100.0 * float(np.sum(pwr[(hz >= 250.0) & (hz < 1000.0)])) / tot,
        'b_pres_pct': 100.0 * float(np.sum(pwr[(hz >= 1000.0) & (hz < 4000.0)])) / tot,
        'b_air_pct': 100.0 * float(np.sum(pwr[hz >= 4000.0])) / tot,
    }


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument('folder', type=Path)
    p.add_argument('--heroes', nargs='*')
    args = p.parse_args()

    files = sorted(args.folder.rglob('*.mp3'))
    if args.heroes:
        allowed = set(args.heroes)
        files = [f for f in files if any(f.stem.startswith(h + '-') for h in allowed)]
    if not files:
        print('No MP3 files found.')
        return
    rows = [measure(f) for f in files]
    rms = np.array([r['rms_db'] for r in rows])
    peak = np.array([r['peak_db'] for r in rows])
    dur = np.array([r['dur'] for r in rows])
    cent = np.array([r['centroid_hz'] for r in rows])
    clips = sum(int(r['clips']) for r in rows)
    summary = {
        'folder': str(args.folder),
        'count': len(rows),
        'total_clips_clipped_samples': clips,
        'rms_db_median': round(float(np.median(rms)), 2),
        'rms_db_min': round(float(np.min(rms)), 2),
        'rms_db_max': round(float(np.max(rms)), 2),
        'rms_spread_db': round(float(np.max(rms) - np.min(rms)), 2),
        'peak_db_max': round(float(np.max(peak)), 2),
        'dur_sec_median': round(float(np.median(dur)), 2),
        'dur_sec_max': round(float(np.max(dur)), 2),
        'centroid_hz_median': round(float(np.median(cent)), 1),
        'band_sub_lt250_pct': round(float(np.median([r['b_sub_pct'] for r in rows])), 1),
        'band_mid_250_1k_pct': round(float(np.median([r['b_mid_pct'] for r in rows])), 1),
        'band_pres_1k_4k_pct': round(float(np.median([r['b_pres_pct'] for r in rows])), 1),
        'band_air_gt4k_pct': round(float(np.median([r['b_air_pct'] for r in rows])), 1),
    }
    print(json.dumps(summary, indent=2))


if __name__ == '__main__':
    main()
