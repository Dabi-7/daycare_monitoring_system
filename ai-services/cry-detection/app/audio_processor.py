from pathlib import Path

import numpy as np

from .audio_preprocessing import load_audio, make_windows
from .model import CryModel


def smooth(probs: np.ndarray, size: int) -> np.ndarray:
    if size <= 1:
        return probs
    return np.convolve(probs, np.ones(size) / size, mode="same")


def find_events(flags: np.ndarray, starts: np.ndarray, probs: np.ndarray,
                win_sec: float, need: int) -> list[dict]:
    events, run_start = [], None
    for i, flag in enumerate(np.append(flags, False)):
        if flag and run_start is None:
            run_start = i
        elif not flag and run_start is not None:
            if i - run_start >= need:
                events.append({
                    "start_sec": round(float(starts[run_start]), 2),
                    "end_sec": round(float(starts[i - 1] + win_sec), 2),
                    "max_probability": round(float(probs[run_start:i].max()), 4),
                })
            run_start = None
    return events


def process_audio(model: CryModel, path: Path) -> dict:
    cfg = model.config
    audio = load_audio(path, cfg.sample_rate)
    windows, starts = make_windows(audio, cfg.sample_rate, cfg.win_sec, cfg.hop_sec)
    probs = model.predict(windows)
    smoothed = smooth(probs, cfg.smooth_win)
    flags = smoothed >= cfg.threshold
    events = find_events(flags, starts, probs, cfg.win_sec, cfg.need)

    return {
        "audio": {
            "duration_sec": round(audio.size / cfg.sample_rate, 2),
            "windows_analysed": len(windows),
        },
        "summary": {
            "cry_detected": bool(events),
            "event_count": len(events),
            "cry_seconds": round(sum(e["end_sec"] - e["start_sec"] for e in events), 2),
            "max_probability": round(float(probs.max()), 4),
        },
        "events": events,
        "timeline": [
            {
                "start_sec": round(float(s), 2),
                "end_sec": round(float(s + cfg.win_sec), 2),
                "probability": round(float(p), 4),
                "is_cry": bool(f),
            }
            for s, p, f in zip(starts, smoothed, flags)
        ],
    }
