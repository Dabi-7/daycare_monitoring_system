import subprocess
from pathlib import Path

import numpy as np


class AudioReadError(Exception):
    pass


def load_audio(path: Path, sample_rate: int) -> np.ndarray:
    command = [
        "ffmpeg", "-nostdin", "-v", "error", "-i", str(path),
        "-vn", "-ac", "1", "-ar", str(sample_rate), "-f", "f32le", "pipe:1",
    ]
    result = subprocess.run(command, capture_output=True)
    if result.returncode != 0:
        raise AudioReadError(f"Could not decode audio from {path.name}")
    audio = np.frombuffer(result.stdout, dtype=np.float32)
    if audio.size == 0:
        raise AudioReadError(f"No audio found in {path.name}")
    return audio


def make_windows(audio: np.ndarray, sample_rate: int, win_sec: float,
                 hop_sec: float) -> tuple[np.ndarray, np.ndarray]:
    win = int(win_sec * sample_rate)
    hop = int(hop_sec * sample_rate)
    if audio.size < win:
        audio = np.pad(audio, (0, win - audio.size))
    starts = np.arange(0, audio.size - win + 1, hop)
    windows = np.stack([audio[s:s + win] for s in starts])
    return windows, starts / sample_rate
