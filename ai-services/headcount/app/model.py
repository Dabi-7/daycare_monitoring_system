"""Loads the YOLO26m headcount model once and detects children in a single frame."""
import threading
from dataclasses import dataclass

import cv2
import numpy as np
import torch
from ultralytics import YOLO

from .config import Settings


@dataclass
class FrameDetections:
    boxes: np.ndarray    # (n, 4) x0, y0, x1, y1 in original frame pixels
    scores: np.ndarray   # (n,) child confidence


class HeadcountModel:
    def __init__(self, settings: Settings):
        self.s = settings
        if settings.device == "auto":
            self.device = 0 if torch.cuda.is_available() else "cpu"
        else:
            self.device = int(settings.device) if settings.device.isdigit() else settings.device
        self.model = YOLO(str(settings.model_path))
        # One prediction at a time: the model object is not safe to share between threads.
        self._lock = threading.Lock()
        self._warm_up()

    def _warm_up(self) -> None:
        self.detect_children(np.zeros((self.s.imgsz, self.s.imgsz, 3), dtype=np.uint8))

    def detect_children(self, frame_bgr: np.ndarray) -> FrameDetections:
        """Stretch the frame to a square (as in training), predict, keep children, rescale boxes."""
        h, w = frame_bgr.shape[:2]
        size = self.s.imgsz
        image = cv2.resize(frame_bgr, (size, size)) if self.s.stretch_to_square else frame_bgr
        with self._lock:
            result = self.model.predict(image, imgsz=size, conf=self.s.child_conf,
                                        device=self.device, verbose=False)[0]
        cls = result.boxes.cls.cpu().numpy().astype(int)
        keep = cls == self.s.child_class_id
        boxes = result.boxes.xyxy.cpu().numpy()[keep]
        scores = result.boxes.conf.cpu().numpy()[keep]
        if self.s.stretch_to_square:
            boxes[:, [0, 2]] *= w / size
            boxes[:, [1, 3]] *= h / size
        return FrameDetections(boxes=boxes, scores=scores)
