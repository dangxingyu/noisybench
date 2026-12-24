"""Media blinders and paired calibration stimuli. No model or OCR services."""

from __future__ import annotations
from dataclasses import dataclass
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
import base64, functools, os, shutil, subprocess, json, re
import cv2
import numpy as np

cv2.setNumThreads(1)

INSTRUCTIONS = (
    "A single visual perception trial. Use only the attached visual input. "
    "No functions, tools, file access, external resources or code. "
    "Reply with just the requested answer, with no commentary."
)
CONTROL = (
    "Read the two-digit number on the moving panel at the beginning and then "
    "the number at the end of this sequence in presentation order. Answer as "
    "two digits, a hyphen, then two digits. If there is no visual input, answer NONE."
)


def hashof(b):
    return sha256(b).hexdigest()


def encode64(b):
    return base64.b64encode(b).decode("ascii")


def ffmpeg():
    if os.environ.get("FF"):
        return os.environ["FF"]
    if shutil.which("ffmpeg"):
        return shutil.which("ffmpeg")
    import imageio_ffmpeg

    return imageio_ffmpeg.get_ffmpeg_exe()


def command(argv, data=b""):
    out = subprocess.run(argv, input=data, capture_output=True, timeout=90)
    if out.returncode:
        raise ValueError("Invalid video transport or codec")
    return out.stdout


def png(img):
    ok, data = cv2.imencode(".png", img, [cv2.IMWRITE_PNG_COMPRESSION, 3])
    if not ok:
        raise ValueError("Invalid frame")
    return data.tobytes()


def pixels(b):
    out = cv2.imdecode(np.frombuffer(b, np.uint8), cv2.IMREAD_COLOR)
    if out is None:
        raise ValueError("Cannot decode PNG")
    return out


def encode_mp4(frames, rate):
    """Full-range, intra-only lossless grayscale H.264. Check the decoded samples."""
    if not frames or not 1 <= rate <= 60:
        raise ValueError("Missing video input")
    imgs = [pixels(b) for b in frames]
    h, w, c = imgs[0].shape
    if any(i.shape != (h, w, 3) or not np.all(i == i[:, :, :1]) for i in imgs):
        raise ValueError("A lossless grayscale source is required")
    raw = b"".join(np.ascontiguousarray(i[:, :, 0]).tobytes() for i in imgs)
    with TemporaryDirectory(prefix="nv-") as d:
        f = Path(d) / "clip.mp4"
        command(
            [
                ffmpeg(),
                "-v",
                "error",
                "-f",
                "rawvideo",
                "-pix_fmt",
                "gray",
                "-s",
                f"{w}x{h}",
                "-r",
                str(rate),
                "-i",
                "pipe:0",
                "-map_metadata",
                "-1",
                "-an",
                "-c:v",
                "libx264",
                "-preset",
                "fast",
                "-threads",
                "2",
                "-crf",
                "0",
                "-g",
                "1",
                "-pix_fmt",
                "yuv420p",
                "-color_range",
                "pc",
                "-movflags",
                "+faststart",
                str(f),
            ],
            raw,
        )
        out = command(
            [
                ffmpeg(),
                "-v",
                "error",
                "-i",
                str(f),
                "-map",
                "0:v:0",
                "-vf",
                "extractplanes=y",
                "-f",
                "rawvideo",
                "-pix_fmt",
                "gray",
                "pipe:1",
            ]
        )
        if out != raw:
            raise ValueError("MP4 failed luma equality")
        return f.read_bytes()


@dataclass(frozen=True, slots=True)
class Packet:
    """Entire public input. No internal index, correct response, scene ID, URL or path."""

    text: str
    frames: tuple[bytes, ...] = ()
    fps: int = 0

    def __post_init__(self):
        if type(self.text) != str or not 1 <= len(self.text) <= 4096:
            raise ValueError("Prompt length")
        if re.search(
            r"(?:https?://|file://|/Users/|sk-or-|[A-Za-z]:\\|[.][.]/|</?tool|__key__)", self.text, re.I
        ):
            raise ValueError("Non-blind prompt")
        if not isinstance(self.frames, tuple) or bool(self.frames) != bool(self.fps):
            raise ValueError("Bad timeline")
        if self.frames and (type(self.fps) != int or not 1 <= self.fps <= 60):
            raise ValueError("Invalid fps")
        if sum(map(len, self.frames)) > 48 * 1024**2:
            raise ValueError("Packet too large")
        shape = None
        for b in self.frames:
            if type(b) != bytes or not b.startswith(b"\x89PNG\r\n\x1a\n") or len(b) > 2**21:
                raise ValueError("Only bounded PNG inputs")
            w, h = np.frombuffer(b[16:24], dtype=">u4")
            if w < 16 or h < 16 or w > 1280 or h > 1280:
                raise ValueError("Invalid raster")
            if int(w) * int(h) * len(self.frames) > 480 * 1280 * 1280:
                raise ValueError("Decoded image limit")
            if shape and shape != (w, h):
                raise ValueError("Dimensions changed")
            shape = (w, h)
            if png(pixels(b)) != b:
                raise ValueError("Noncanonical PNG or metadata")

    def transport(self, kind):
        if kind == "text" and not self.frames:
            return ()
        if kind == "frames" and self.frames:
            return self.frames
        if kind == "video" and self.frames:
            return (encode_mp4(self.frames, self.fps),)
        raise ValueError("Incompatible transport")

    def digest(self):
        return hashof(
            json.dumps(
                [self.text, self.fps, list(map(hashof, self.frames))], separators=(",", ":")
            ).encode()
        )

    def sample(self, n):
        ix = indices(len(self.frames), n)
        return Packet(self.text, tuple(self.frames[i] for i in ix), self.fps), ix


def indices(n, k):
    if type(n) != int or type(k) != int or not 1 <= k <= n:
        raise ValueError("Invalid sample")
    return [int(i) for i in np.linspace(0, n - 1, k).round()] if k != 1 else [n // 2]


@functools.lru_cache(maxsize=8)
def calibration(seed=495808):
    """Flip only time. There are no labels on disk and no identifiers in the prompt."""
    rng = np.random.default_rng(seed)
    a, b = map(str, rng.choice(np.arange(11, 99), size=2, replace=False))
    seq = []
    for i in range(12):
        # Broad contrast for this routing diagnostic, not a scored noise example.
        img = np.full((160, 240), 233, np.uint8)
        x = 91 + int(round(58 * i / 11))
        y = 80 + int(round(17 * np.sin(i * np.pi * 2 / 11)))
        cv2.rectangle(img, (x - 65, y - 40), (x + 65, y + 40), 25, -1)
        number = a if i < 6 else b
        font = cv2.FONT_HERSHEY_DUPLEX
        (w, h), _ = cv2.getTextSize(number, font, 2.5, 5)
        cv2.putText(img, number, (x - w // 2, y + h // 2), font, 2.5, 249, 5, cv2.LINE_AA)
        seq.append(png(cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)))
    forward = Packet(CONTROL, tuple(seq), 4)
    backward = Packet(CONTROL, forward.frames[::-1], 4)
    return {
        "forward": (forward, f"{a}-{b}"),
        "reverse": (backward, f"{b}-{a}"),
        "absent": (Packet(CONTROL), "NONE"),
    }


def user_message(pkt):
    # CLI stream-json. No filenames, tools, key or manifests in this object.
    items = [{"type": "text", "text": pkt.text}]
    for b in pkt.frames:
        items.append(
            {"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": encode64(b)}}
        )
    return {"type": "user", "message": {"role": "user", "content": items}}
