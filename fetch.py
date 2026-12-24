#!/usr/bin/env python3
"""Install the versioned NoisyBench videos. Requires only the Python standard library."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import sys
import tempfile
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BANK = ROOT / "benchmark/data/bank"
PLAN = json.loads((ROOT / "protocol/downloads.json").read_text(encoding="utf-8"))
URL = "https://github.com/dangxingyu/noisybench/releases/download/" + PLAN["release"] + "/"
SETS = {
    "skeleton": ("skeleton",),
    "full": ("skeleton", "additional"),
    "reconstruction": ("reconstruction", "references"),
    "chase": ("chase",),
    "all": ("skeleton", "additional", "reconstruction", "references", "chase"),
}


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def valid(path, size, sha256):
    return (
        not path.is_symlink() and path.is_file() and path.stat().st_size == size and digest(path) == sha256
    )


def transfer(part, cache):
    """Resume a public release download. No auth or inference requests."""
    cache.mkdir(parents=True, exist_ok=True)
    path = cache / (part["name"] + ".part")
    if path.is_symlink():
        raise ValueError("Refusing symlink in download cache")
    size = part["bytes"]
    last = None
    for attempt in range(4):
        offset = path.stat().st_size if path.exists() else 0
        if offset == size and valid(path, size, part["sha256"]):
            return path
        if offset >= size:
            path.unlink()
            offset = 0
        headers = {"Accept": "application/octet-stream", "User-Agent": "NoisyBench-Retest/49"}
        if offset:
            headers["Range"] = f"bytes={offset}-"
        request = urllib.request.Request(URL + part["name"], headers=headers)
        try:
            with urllib.request.urlopen(request, timeout=120) as r:
                if r.status == 206:
                    if not r.headers.get("Content-Range", "").startswith(f"bytes {offset}-"):
                        raise ValueError("Unexpected response range")
                elif r.status == 200:
                    offset = 0
                else:
                    raise ValueError(f"Unexpected HTTP status {r.status}")
                print(f"Fetching {part['name']}  {offset / 1e6:.1f} / {size / 1e6:.1f} MB", flush=True)
                with path.open("ab" if offset else "wb") as f:
                    while block := r.read(1024 * 1024):
                        if f.tell() + len(block) > size:
                            raise ValueError("Server returned more bytes than specified")
                        f.write(block)
            if valid(path, size, part["sha256"]):
                return path
            last = "Incomplete transfer or SHA-256 mismatch"
        except (TimeoutError, ConnectionError, urllib.error.URLError) as e:
            last = str(e)
            if isinstance(e, urllib.error.HTTPError) and e.code in (401, 403, 404):
                break
        if attempt < 3:
            time.sleep(2**attempt)
    raise ValueError(f"{last}. Download {URL + part['name']} manually and use --from-dir.")


def install(part, src, bank=BANK):
    if not valid(src, part["bytes"], part["sha256"]):
        raise ValueError(f"Wrong size or SHA-256 for {src.name}")
    with zipfile.ZipFile(src) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)) or set(names) != set(part["files"]):
            raise ValueError("Release inventory mismatch")
        for rel, spec in part["files"].items():
            path = bank / rel
            allowed = {"clips", "reconstruction", "host/geometry", "chase", "host/chase"}
            if (
                Path(rel).parent.as_posix() not in allowed
                or path.parent.is_symlink()
                or path.parent.resolve() != bank.resolve() / Path(rel).parent
                or archive.getinfo(rel).file_size != spec["size"]
            ):
                raise ValueError("Unexpected path or size in release")
            if valid(path, **spec):
                continue
            if path.exists() or path.is_symlink():
                raise ValueError(f"Move the modified local file before installing: {path}")
            path.parent.mkdir(parents=True, exist_ok=True)
            with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as dst:
                tmp = Path(dst.name)
                try:
                    with archive.open(rel) as stream:
                        shutil.copyfileobj(stream, dst, 1024 * 1024)
                except BaseException:
                    dst.close()
                    tmp.unlink(missing_ok=True)
                    raise
            try:
                if not valid(tmp, **spec):
                    raise ValueError(f"Bad digest for {rel}")
                os.replace(tmp, path)
            finally:
                tmp.unlink(missing_ok=True)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("bundle", choices=SETS)
    cli.add_argument("--from-dir", type=Path, help="Use manually downloaded ZIPs without network access")
    cli.add_argument("--check", action="store_true", help="Only verify local media, never download")
    args = cli.parse_args()
    for name in SETS[args.bundle]:
        part = PLAN["parts"][name]
        missing = [rel for rel, spec in part["files"].items() if not valid(BANK / rel, **spec)]
        if missing and args.check:
            raise ValueError(f"{name} has {len(missing)} missing or changed files. First: {missing[0]}")
        if missing:
            src = (
                args.from_dir / part["name"]
                if args.from_dir is not None
                else transfer(part, ROOT / ".cache")
            )
            install(part, src)
            if args.from_dir is None:
                src.unlink()
        print(f"{name} OK  {len(part['files'])} files verified", flush=True)


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, zipfile.BadZipFile) as e:
        sys.exit(str(e))
