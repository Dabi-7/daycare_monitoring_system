import threading
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

N_FFT = 1024
HOP = 320
MEL_BINS = 64
AMIN = 1e-10


class LogMel(nn.Module):
    def __init__(self):
        super().__init__()
        self.conv_real = nn.Conv1d(1, N_FFT // 2 + 1, N_FFT, stride=HOP, bias=False)
        self.conv_imag = nn.Conv1d(1, N_FFT // 2 + 1, N_FFT, stride=HOP, bias=False)
        self.melW = nn.Parameter(torch.zeros(N_FFT // 2 + 1, MEL_BINS))

    def forward(self, wave: torch.Tensor) -> torch.Tensor:
        x = F.pad(wave[:, None, :], (N_FFT // 2, N_FFT // 2), mode="reflect")
        power = self.conv_real(x) ** 2 + self.conv_imag(x) ** 2
        mel = torch.matmul(power.transpose(1, 2), self.melW)
        return 10.0 * torch.log10(torch.clamp(mel, min=AMIN))[:, None, :, :]


class ConvBlock(nn.Module):
    def __init__(self, in_ch: int, out_ch: int):
        super().__init__()
        self.conv1 = nn.Conv2d(in_ch, out_ch, 3, padding=1, bias=False)
        self.conv2 = nn.Conv2d(out_ch, out_ch, 3, padding=1, bias=False)
        self.bn1 = nn.BatchNorm2d(out_ch)
        self.bn2 = nn.BatchNorm2d(out_ch)

    def forward(self, x: torch.Tensor, pool: tuple[int, int]) -> torch.Tensor:
        x = F.relu(self.bn1(self.conv1(x)))
        x = F.relu(self.bn2(self.conv2(x)))
        return F.avg_pool2d(x, pool)


class Cnn14(nn.Module):
    def __init__(self):
        super().__init__()
        self.logmel = LogMel()
        self.bn0 = nn.BatchNorm2d(MEL_BINS)
        channels = [1, 64, 128, 256, 512, 1024, 2048]
        for i in range(6):
            setattr(self, f"conv_block{i + 1}", ConvBlock(channels[i], channels[i + 1]))
        self.fc1 = nn.Linear(2048, 2048)
        self.fc_audioset = nn.Linear(2048, 527)

    def forward(self, wave: torch.Tensor) -> torch.Tensor:
        x = self.logmel(wave)
        x = self.bn0(x.transpose(1, 3)).transpose(1, 3)
        for i in range(6):
            x = getattr(self, f"conv_block{i + 1}")(x, (2, 2) if i < 5 else (1, 1))
        x = x.mean(dim=3)
        x = F.max_pool1d(x, 3, 1, 1) + F.avg_pool1d(x, 3, 1, 1)
        x = x.max(dim=2).values + x.mean(dim=2)
        return F.relu(self.fc1(x))


class CryHead(nn.Module):
    def __init__(self):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(2048, 256), nn.ReLU(), nn.Dropout(),
            nn.Linear(256, 64), nn.ReLU(),
            nn.Linear(64, 1),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x).squeeze(1)


@dataclass(frozen=True)
class CryConfig:
    threshold: float
    need: int
    smooth_win: int
    sample_rate: int
    win_sec: float
    hop_sec: float


def rename_backbone_keys(state: dict) -> dict:
    renamed = {}
    for key, value in state.items():
        key = key.replace("spectrogram_extractor.stft.", "logmel.")
        key = key.replace("logmel_extractor.melW", "logmel.melW")
        renamed[key] = value
    return renamed


class CryModel:
    def __init__(self, model_path: Path, device: str):
        if device == "auto":
            device = "cuda" if torch.cuda.is_available() else "cpu"
        self.device = torch.device(device)
        checkpoint = torch.load(model_path, map_location="cpu", weights_only=True)
        cfg = checkpoint["config"]
        self.config = CryConfig(
            threshold=float(cfg["thr"]),
            need=int(cfg["need"]),
            smooth_win=int(cfg["smooth_win"]),
            sample_rate=int(cfg["sr"]),
            win_sec=float(cfg["win_sec"]),
            hop_sec=float(cfg["hop_sec"]),
        )
        self.backbone = Cnn14()
        self.backbone.load_state_dict(rename_backbone_keys(checkpoint["backbone"]))
        self.head = CryHead()
        self.head.load_state_dict(checkpoint["head"])
        self.backbone.to(self.device).eval()
        self.head.to(self.device).eval()
        self._lock = threading.Lock()

    @torch.inference_mode()
    def predict(self, windows: np.ndarray, batch_size: int = 16) -> np.ndarray:
        probs = []
        with self._lock:
            for start in range(0, len(windows), batch_size):
                batch = torch.from_numpy(windows[start:start + batch_size]).to(self.device)
                probs.append(torch.sigmoid(self.head(self.backbone(batch))).cpu().numpy())
        return np.concatenate(probs)
