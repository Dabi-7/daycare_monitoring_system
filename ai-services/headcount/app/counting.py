"""Turns raw per-frame child detections into the reported child count.

Rule (from training, see headcount_child_config.json):
    children = round(calib_a * percentile(last `window` detection counts) + calib_b)
"""
from collections import deque

import numpy as np


def calibrate(raw_count: float, a: float, b: float) -> int:
    """Correct the model's systematic count error; never negative.

    No detections means no children: the correction was fitted on rooms with ~8.5 children,
    and applied to 0 it would report round(b) = 1 child in an empty room.
    """
    if raw_count <= 0:
        return 0
    return max(0, int(round(a * raw_count + b)))


class SmoothedCounter:
    """Keeps the last `window` raw counts and reports their percentile, calibrated."""

    def __init__(self, window: int, percentile: float, a: float, b: float):
        self.history: deque[int] = deque(maxlen=max(1, window))
        self.percentile = percentile
        self.a, self.b = a, b

    def update(self, raw_count: int) -> tuple[float, int]:
        """Add one sampled frame's detection count; return (smoothed raw, reported children)."""
        self.history.append(raw_count)
        smoothed = float(np.percentile(list(self.history), self.percentile))
        return smoothed, calibrate(smoothed, self.a, self.b)
