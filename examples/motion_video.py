"""Prepare a Skeleton MP4 and a native request template offline, with no answer access."""

import argparse
import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

import motion as m


def payload(label, file_id):
    """The hosted request for one uploaded file. This function does no I/O."""
    if label not in m.selection("skeleton"):
        raise ValueError("Expected a v50 Skeleton ID")
    q = m.TASKS[label]
    c = m.CLIPS[q["take"]]
    seconds = c["frames"] / c["fps"]
    intro = "silent video"
    duration = f"{seconds:.8f}"
    sampling = f"{64 / seconds:.8f} fps (target 64 frames)"
    if label == "B28":  # Preserve the wording of the initial pilot.
        intro, duration, sampling = "silent, five-second video", "5", "12.8 fps"
    reply = {
        "choice": "Return only one uppercase option letter.",
        "side": "Return only the lowercase side requested.",
        "text4": "Return only the requested four-character JSON string.",
    }[q["format"]]
    instructions = (
        f"Use only this {intro} and the question. Use the provided native video_read tool exactly once "
        f"to inspect the full 0 to {duration} second interval as frames at {sampling}, in chronological order. "
        f"The video is {c['width']} x {c['height']}, {c['fps']} fps. Do not request metadata, audio, repeats, "
        f"tools other than video_read, outside files or network resources. {reply} "
        "If no frames are available, say NONE. Request an uncompressed video read with frame context "
        "compression disabled. Keep the source dimensions and do not crop."
    )
    return {
        "model": "gpt-6.3-astra",
        "image": {"context_compression": "disabled"},
        "store": False,
        "tools": [{"type": "video_read", "execution": "server"}],
        "instructions": instructions,
        "input": [
            {
                "role": "user",
                "content": [
                    {
                        "type": "input_video_reference",
                        "file_id": file_id,
                        "execution": "server",
                    },
                    {
                        "type": "input_text",
                        "text": q["prompt"].removesuffix(" No tools."),
                    },
                ],
            }
        ],
        "parallel_tool_calls": False,
        "max_tool_calls": 1,
        "max_output_tokens": 4096,
        "reasoning": {"effort": "high"},
    }


def _encode(c, path, ffmpeg):
    # Use only the brightness channel. Full range avoids gray-level remapping.
    cmd = [
        ffmpeg,
        "-nostdin",
        "-loglevel",
        "error",
        "-n",
        "-f",
        "rawvideo",
        "-pixel_format",
        "gray",
        "-video_size",
        f"{c['width']}x{c['height']}",
        "-framerate",
        str(c["fps"]),
        "-i",
        "pipe:0",
        "-map",
        "0:v:0",
        "-an",
        "-c:v",
        "libx264",
        "-threads",
        "2",
        "-preset",
        "veryfast",
        "-qp",
        "0",
        "-pix_fmt",
        "yuv420p",
        "-color_range",
        "pc",
        "-x264-params",
        "fullrange=on:keyint=60",
        "-movflags",
        "+faststart",
        str(path),
    ]
    ids = list(range(c["frames"]))
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
        for image in m.frames(c, "dynamic", ids):
            proc.stdin.write(image.tobytes())
        proc.stdin.close()
        if proc.wait():
            raise RuntimeError("FFmpeg could not encode this input")
    cmd = [
        ffmpeg,
        "-nostdin",
        "-loglevel",
        "error",
        "-threads",
        "2",
        "-i",
        str(path),
        "-vf",
        "extractplanes=y",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "gray",
        "pipe:1",
    ]
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
        for index, image in enumerate(m.frames(c, "dynamic", ids)):
            if proc.stdout.read(image.nbytes) != image.tobytes():
                raise ValueError(f"Decoded luma changed at frame {index}")
        if proc.stdout.read(1) or proc.wait():
            raise ValueError("Video length or decoder failure")


def prepare(label, destination, ffmpeg="ffmpeg"):
    request = payload(label, "FILE_ID")
    c = m.CLIPS[m.TASKS[label]["take"]]
    dest = Path(destination)
    if dest.exists():
        raise FileExistsError(dest)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        work = Path(temp) / "input"
        work.mkdir()
        clip = work / "clip.mp4"
        if m.TASKS[label]["track"] == "points":
            shutil.copyfile(m.verify_asset(c, "sparse"), clip)
        else:
            _encode(c, clip, ffmpeg)
        (work / "request.json").write_text(
            json.dumps(request, ensure_ascii=False, indent=2) + "\n"
        )
        work.rename(dest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("label", choices=m.selection("skeleton"))
    parser.add_argument("destination", type=Path)
    parser.add_argument("--ffmpeg", default=os.environ.get("FFMPEG", "ffmpeg"))
    args = parser.parse_args()
    prepare(args.label, args.destination, args.ffmpeg)
