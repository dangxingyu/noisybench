"""Prepare a v50 MP4 and a native request template offline, with no answer access."""

import argparse
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

import motion as m


def clip_info(label):
    """The inclusive source window and dimensions delivered in the hosted clip."""
    if label not in m.selection("all"):
        raise ValueError("Expected a v50 primary task ID")
    q = m.TASKS[label]
    c = m.CLIPS[q["take"]]
    start, end = q.get("interval", [0, c["frames"] - 1])
    if not (0 <= start <= end < c["frames"] and c["fps"] == 60):
        raise ValueError("Unexpected time range or frame rate")
    if (start, end) != (q["indices"][0], q["indices"][-1]):
        raise ValueError("Clip must match the reference endpoints")
    if q["format"] == "boxes" and q["time_origin"] != start:
        raise ValueError("Incorrect tracking time origin")
    width = c["width"]
    if q["kind"] == "camera":
        width += 8 + c["height"]
        if not (q["path_frames"][0] <= start and end <= q["path_frames"][-1]):
            raise ValueError("Missing candidate path samples")
    return {
        "first": start,
        "last": end,
        "frames": end - start + 1,
        "fps": c["fps"],
        "width": width,
        "height": c["height"],
    }


def question(label):
    """Keep the original question. Adapt only metadata tied to the fixed image sampler."""
    q = m.TASKS[label]
    text = q["prompt"].removesuffix(" No tools.")
    if q["skeleton"]:
        return text  # Exactly the previously published requests.
    if q["kind"] == "camera":
        text = text.replace(
            "You see 64 chronological frames sampled from frames ",
            "The video covers source frames ",
            1,
        )
    text = text.replace(
        "The first 32 images are from A and the next 32 from B.",
        "The first half is from A and the second half is from B.",
    )
    text = text.replace(
        "The first 32 images are from shot one and the next 32 from shot two.",
        "Shot one is the first half and shot two is the second half.",
    )
    # The actual native timestamps are chosen by the server and can differ from the PNG grid.
    return re.sub(
        r"(?im)^(?:Reference )?sampling grid in source frames[^\n]*\n[0-9, ]+\n",
        "Use video timestamps to locate the requested source frames at 60 fps.\n",
        text,
    )


def payload(label, file_id):
    """The hosted request for one uploaded file. This function does no I/O."""
    c = clip_info(label)
    q = m.TASKS[label]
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
    }.get(q["format"], "Return only the requested answer in the specified format.")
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
                        "text": question(label),
                    },
                ],
            }
        ],
        "parallel_tool_calls": False,
        "max_tool_calls": 1,
        "max_output_tokens": 4096,
        "reasoning": {"effort": "high"},
    }


def source_frames(label):
    """All frames at source rate, including synchronized path diagrams if applicable."""
    info = clip_info(label)
    q = m.TASKS[label]
    c = m.CLIPS[q["take"]]
    ids = list(range(info["first"], info["last"] + 1))
    frames = m.frames(c, m.variant(q, "primary"), ids)
    for t, frame in zip(ids, frames, strict=True):
        yield m.diagram(frame, q, t) if q["kind"] == "camera" else frame


def _encode(label, path, ffmpeg):
    # Keep the noise channel exact. Use lossless RGB for colored path diagrams.
    c = clip_info(label)
    rgb = m.TASKS[label]["kind"] == "camera"
    cmd = [
        ffmpeg,
        "-nostdin",
        "-loglevel",
        "error",
        "-n",
        "-f",
        "rawvideo",
        "-pixel_format",
        "bgr24" if rgb else "gray",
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
        "libx264rgb" if rgb else "libx264",
        "-threads",
        "2",
        "-preset",
        "veryfast",
        "-qp",
        "0",
        "-pix_fmt",
        "bgr24" if rgb else "yuv420p",
        "-color_range",
        "pc",
        "-x264-params",
        "fullrange=on:keyint=60",
        "-movflags",
        "+faststart",
        str(path),
    ]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
        for image in source_frames(label):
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
        *([] if rgb else ["-vf", "extractplanes=y"]),
        "-f",
        "rawvideo",
        "-pix_fmt",
        "bgr24" if rgb else "gray",
        "pipe:1",
    ]
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
        for index, image in enumerate(source_frames(label)):
            if proc.stdout.read(image.nbytes) != image.tobytes():
                raise ValueError(f"Decoded pixels changed at frame {index}")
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
            _encode(label, clip, ffmpeg)
        (work / "request.json").write_text(
            json.dumps(request, ensure_ascii=False, indent=2) + "\n"
        )
        work.rename(dest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("label", choices=m.selection("all"))
    parser.add_argument("destination", type=Path)
    parser.add_argument("--ffmpeg", default=os.environ.get("FFMPEG", "ffmpeg"))
    args = parser.parse_args()
    prepare(args.label, args.destination, args.ffmpeg)
