"""Content-verified, selective downloads for the motion task collection."""

from __future__ import annotations
import hashlib, os, sys, tempfile, time, urllib.request, zipfile
from pathlib import Path

RELEASE = "https://github.com/dangxingyu/noisybench/releases/download/"


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def matches(path, info):
    return path.is_file() and path.stat().st_size == info["bytes"] and digest(path) == info["sha256"]


def target(root, relative):
    root = root.resolve()
    file = root / relative
    if not file.parent.resolve().is_relative_to(root) or not relative or file.is_symlink():
        raise ValueError("Invalid asset path")
    return file


def install(source, dest, info):
    """Write verified members atomically. Never overwrite a file with unknown contents."""
    if dest.exists():
        if not matches(dest, info):
            raise ValueError(f"Unexpected local data in {dest}. Move it aside before retrying.")
        return
    dest.parent.mkdir(exist_ok=True, parents=True)
    with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            left = info["bytes"]
            while left:
                b = source.read(min(1048576, left))
                if not b:
                    raise ValueError("Truncated download")
                f.write(b)
                left -= len(b)
            if source.read(1):
                raise ValueError("Oversized download")
            f.close()
            if not matches(tmp, info):
                raise ValueError("Digest mismatch")
            os.link(tmp, dest)
        finally:
            tmp.unlink(missing_ok=True)


def download(tag, name, file, info):
    if matches(file, info):
        return
    request = urllib.request.Request(RELEASE + tag + "/" + name, headers={"User-Agent": "NoisyBench-v50"})
    for i in range(3):
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                install(response, file, info)
            return
        except (OSError, TimeoutError):
            if i == 2:
                raise
            time.sleep(2**i)


def fetch(index, required, root, *, dry_run=False, keep=False):
    """One copy per referenced take. Display encodes never substitute for noise inputs."""
    missing = {key: info for key, info in required.items() if not matches(target(root, key), info)}
    cache = root / ".archives"
    seen = set()
    bundles = []
    for spec in index["bundles"]:
        needed = set(spec["members"]) & set(missing)
        if not needed:
            continue
        bundles.append((spec, needed))
        seen.update(needed)
    direct = sorted(set(missing) & set(index["originals"]))
    if set(missing) != seen | set(direct):
        raise ValueError("Asset is absent from the release index")
    n = sum(s["bytes"] for s, _ in bundles if not matches(target(cache, s["file"]), s))
    n += sum(missing[k]["bytes"] for k in direct)
    plan = dict(
        assets=len(required),
        missing=len(missing),
        downloads_bytes=n,
        bundles=[s["file"] for s, _ in bundles],
        rgb_files=len(direct),
    )
    if dry_run or not missing:
        return plan
    if cache.is_symlink():
        raise ValueError("Invalid archive directory")
    loaded = set()
    for spec, needed in bundles:
        name = spec["file"]
        print(f"Fetching {name} ({spec['bytes'] / 1e6:.1f} MB)", file=sys.stderr)
        file = target(cache, name)
        download(index["tag"], name, file, spec)
        with zipfile.ZipFile(file) as z:
            if z.namelist() != spec["members"]:
                raise ValueError("Unexpected bundle contents")
            for member in sorted(needed):
                with z.open(member) as src:
                    install(src, target(root, member), missing[member])
                loaded.add(member)
        if not keep:
            file.unlink()
    for key in direct:
        print(f"Fetching {key}", file=sys.stderr)
        download(index["webtag"], index["originals"][key], target(root, key), missing[key])
        loaded.add(key)
    if set(missing) != loaded:
        raise ValueError("Incomplete fetch")
    return dict(plan, installed=len(loaded))
