"""Reads a video, analyses one frame then skips `skip_frames` frames, and builds the count timeline."""
from pathlib import Path

import cv2
import numpy as np

from .config import Settings
from .counting import SmoothedCounter
from .model import FrameDetections, HeadcountModel

BOX_COLOUR = (255, 140, 30)      # BGR
TEXT_COLOUR = (0, 255, 255)
MAX_OUTPUT_WIDTH = 1280


class VideoReadError(Exception):
    """The file could not be opened or contained no readable frames."""


def draw(frame: np.ndarray, det: FrameDetections, children: int, t: float) -> np.ndarray:
    vis = frame.copy()
    for (x0, y0, x1, y1), score in zip(det.boxes.astype(int), det.scores):
        cv2.rectangle(vis, (x0, y0), (x1, y1), BOX_COLOUR, 2)
        cv2.putText(vis, f"{score:.2f}", (x0, max(12, y0 - 4)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, BOX_COLOUR, 1)
    cv2.putText(vis, f"children: {children}  (this frame: {len(det.scores)})  t={t:.0f}s",
                (10, 35), cv2.FONT_HERSHEY_SIMPLEX, 1.0, TEXT_COLOUR, 2)
    if vis.shape[1] > MAX_OUTPUT_WIDTH:
        vis = cv2.resize(vis, (MAX_OUTPUT_WIDTH, round(vis.shape[0] * MAX_OUTPUT_WIDTH / vis.shape[1])))
    return vis


def process_video(model: HeadcountModel, s: Settings, video: Path, skip_frames: int,
                  max_seconds: float | None, annotated_out: Path | None) -> dict:
    cap = cv2.VideoCapture(str(video))
    if not cap.isOpened():
        raise VideoReadError(f"Could not open video: {video.name}")

    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    step = skip_frames + 1                         # e.g. skip 10 -> frames 0, 11, 22, ...
    counter = SmoothedCounter(s.window_samples, s.window_percentile, s.calib_a, s.calib_b)

    timeline, writer, idx = [], None, 0
    try:
        while max_seconds is None or idx / fps <= max_seconds:
            if idx % step:                         # skipped frame: grab only, no decoding
                if not cap.grab():
                    break
                idx += 1
                continue
            ok, frame = cap.read()
            if not ok:
                break
            t = idx / fps
            det = model.detect_children(frame)
            smoothed, children = counter.update(len(det.scores))
            timeline.append({"time_sec": round(t, 2), "raw_detections": len(det.scores),
                             "smoothed": smoothed, "children": children})

            if annotated_out is not None:
                vis = draw(frame, det, children, t)
                if writer is None:
                    annotated_out.parent.mkdir(parents=True, exist_ok=True)
                    writer = cv2.VideoWriter(str(annotated_out), cv2.VideoWriter_fourcc(*"mp4v"),
                                             max(1.0, fps / step),
                                             (vis.shape[1], vis.shape[0]))
                writer.write(vis)
            idx += 1
    finally:
        cap.release()
        if writer is not None:
            writer.release()

    if not timeline:
        raise VideoReadError(f"No readable frames in video: {video.name}")

    reported = np.array([p["children"] for p in timeline])
    return {
        "video": {"fps": round(fps, 3), "frame_count": frame_count,
                  "duration_sec": round(frame_count / fps, 2) if frame_count else timeline[-1]["time_sec"],
                  "frames_analysed": len(timeline), "skip_frames": skip_frames},
        "summary": {"children_median": int(round(float(np.median(reported)))),
                    "children_min": int(reported.min()), "children_max": int(reported.max()),
                    "children_final": int(reported[-1])},
        "timeline": timeline,
    }
