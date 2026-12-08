from pathlib import Path

import cv2
import numpy as np

from .config import Settings
from .counting import SmoothedCounter
from .model import FrameDetections, PersonModel
from .video_processor import MAX_OUTPUT_WIDTH, TEXT_COLOUR, VideoReadError

BOX_COLOUR = (80, 200, 120)


def draw(frame: np.ndarray, det: FrameDetections, persons: int, t: float) -> np.ndarray:
    vis = frame.copy()
    for (x0, y0, x1, y1), score in zip(det.boxes.astype(int), det.scores):
        cv2.rectangle(vis, (x0, y0), (x1, y1), BOX_COLOUR, 2)
        cv2.putText(vis, f"{score:.2f}", (x0, max(12, y0 - 4)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, BOX_COLOUR, 1)
    cv2.putText(vis, f"persons: {persons}  (this frame: {len(det.scores)})  t={t:.0f}s",
                (10, 35), cv2.FONT_HERSHEY_SIMPLEX, 1.0, TEXT_COLOUR, 2)
    if vis.shape[1] > MAX_OUTPUT_WIDTH:
        vis = cv2.resize(vis, (MAX_OUTPUT_WIDTH, round(vis.shape[0] * MAX_OUTPUT_WIDTH / vis.shape[1])))
    return vis


def process_person_video(model: PersonModel, s: Settings, video: Path, skip_frames: int,
                         max_seconds: float | None, annotated_out: Path | None) -> dict:
    cap = cv2.VideoCapture(str(video))
    if not cap.isOpened():
        raise VideoReadError(f"Could not open video: {video.name}")

    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    step = skip_frames + 1
    counter = SmoothedCounter(s.window_samples, s.window_percentile, 1.0, 0.0)

    timeline, writer, idx = [], None, 0
    try:
        while max_seconds is None or idx / fps <= max_seconds:
            if idx % step:
                if not cap.grab():
                    break
                idx += 1
                continue
            ok, frame = cap.read()
            if not ok:
                break
            t = idx / fps
            det = model.detect_persons(frame)
            smoothed, persons = counter.update(len(det.scores))
            timeline.append({"time_sec": round(t, 2), "raw_detections": len(det.scores),
                             "smoothed": smoothed, "persons": persons})

            if annotated_out is not None:
                vis = draw(frame, det, persons, t)
                if writer is None:
                    annotated_out.parent.mkdir(parents=True, exist_ok=True)
                    writer = cv2.VideoWriter(str(annotated_out), cv2.VideoWriter_fourcc(*"mp4v"),
                                             max(1.0, fps / step), (vis.shape[1], vis.shape[0]))
                writer.write(vis)
            idx += 1
    finally:
        cap.release()
        if writer is not None:
            writer.release()

    if not timeline:
        raise VideoReadError(f"No readable frames in video: {video.name}")

    reported = np.array([p["persons"] for p in timeline])
    return {
        "video": {"fps": round(fps, 3), "frame_count": frame_count,
                  "duration_sec": round(frame_count / fps, 2) if frame_count else timeline[-1]["time_sec"],
                  "frames_analysed": len(timeline), "skip_frames": skip_frames},
        "summary": {"persons_median": int(round(float(np.median(reported)))),
                    "persons_min": int(reported.min()), "persons_max": int(reported.max()),
                    "persons_final": int(reported[-1])},
        "timeline": timeline,
    }
