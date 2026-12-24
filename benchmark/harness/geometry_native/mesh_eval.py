"""Neutral evaluation of rigid-part and deformable world estimates.

Only finite numeric arrays are accepted. The evaluator never imports submitted code.
Coordinates are right/down/forward. Vertices use the first camera at t=0.
"""

from pathlib import Path
from functools import lru_cache
import ctypes as C, subprocess as sp, tempfile, os, zipfile, sys
import numpy as np

# Poses are indexed by sample position. The source frame numbers vary by scene
# and are given by calibration.npz["frames"]. The last displacement runs backward.
SAMPLE_COUNT = 8
STEP = np.r_[np.arange(1, SAMPLE_COUNT), SAMPLE_COUNT - 2]
H, W = 192, 288
Y, X = np.mgrid[:H, :W].astype(np.float64) + 0.75
SCHEMA = {"vertices", "faces", "part", "poses"}
BASE = Path(__file__).resolve().parent
EYE = np.eye(4)[:3]
MAX = 224 * 1024**2


def require(b, reason):
    if not b:
        raise ValueError(reason)


@lru_cache(None)
def tracer():
    with tempfile.TemporaryDirectory() as d:
        lib = Path(d) / ("mesh.dll" if sys.platform == "win32" else "mesh.so")
        compiler = os.environ.get("CXX", "c++")
        sp.run(
            [compiler, "-std=c++17", "-O3", "-shared", "-fPIC", str(BASE / "raster.cpp"), "-o", str(lib)],
            check=True,
        )
        fn = C.CDLL(str(lib)).trace
        fn.argtypes = [C.c_int] * 4 + [C.c_float] * 2 + [C.c_void_p] * 6
        fn.restype = C.c_int
        return fn


def read(path, schema=SCHEMA):
    require(not path.is_symlink() and path.is_file() and path.stat().st_size <= MAX, "Invalid file")
    with zipfile.ZipFile(path) as z:
        entries = z.infolist()
        require(
            len(entries) == len(schema) and {i.filename for i in entries} == {k + ".npy" for k in schema},
            "Expected numeric mesh schema",
        )
        require(sum(i.file_size for i in entries) <= MAX, "Uncompressed size exceeds limit")
        for entry in entries:
            with z.open(entry) as stream:
                version = np.lib.format.read_magic(stream)
                require(version in ((1, 0), (2, 0)), "Unsupported NPY header")
                fn = (
                    np.lib.format.read_array_header_1_0
                    if version == (1, 0)
                    else np.lib.format.read_array_header_2_0
                )
                shape, _, typ = fn(stream)
                require(
                    typ.kind in "fiu" and len(shape) <= 4 and typ.itemsize <= 8,
                    "Only numeric scalar dtypes",
                )
                n = int(typ.itemsize)
                for a in shape:
                    require(0 < a <= 7000000, "Unexpected array dimension")
                    n *= int(a)
                require(n + stream.tell() == entry.file_size, "Array size mismatch")
    with np.load(path, allow_pickle=False) as z:
        return {k: z[k] for k in schema}


def same(x, y):
    return np.abs(x - y).max() <= 1.0e-5


def check(a, edit=False, source=False):
    require(set(a) == SCHEMA, "Expected vertices faces part poses")
    v, f, s, m = (a[k] for k in ("vertices", "faces", "part", "poses"))
    require(v.ndim == f.ndim == 2 and v.shape[1] == 3 and f.shape[1] == 3, "Expected triangular mesh")
    require(3 <= len(v) and 1 <= len(f) and s.shape == (len(v),), "Invalid group labels")
    require(len(v) <= 4000000 and len(f) <= 7000000, "Mesh size exceeds budget")
    require(
        m.ndim == 4 and m.shape[0] == SAMPLE_COUNT and m.shape[2:] == (3, 4) and 1 <= m.shape[1] <= 4096,
        "Expected [8,P,3,4] poses",
    )
    require(f.dtype.kind in "iu" and s.dtype.kind in "iu", "Faces and part must be integer arrays")
    require(
        s.min() >= 0 and int(s.max()) < m.shape[1] and f.min() >= 0 and int(f.max()) < len(v),
        "Index out of bounds",
    )
    for i in [1, 2]:
        require(np.all(s[f[:, 0]] == s[f[:, i]]), "Mixed-part triangle")
    require(v.dtype.kind == m.dtype.kind == "f", "Vertices and poses must be floats")
    require(np.isfinite(v).all() and np.isfinite(m).all(), "Non-finite geometry")
    require(np.max(abs(v)) <= 1e4 and np.max(abs(m)) <= 1e4, "Geometry out of range")
    require(same(m[:, 0], EYE), "Non-identity static group")
    m = np.asarray(m, dtype=np.float64)
    singular = np.linalg.svd(m[..., :3], compute_uv=False)
    require(
        singular.min() >= 1.0e-7 and singular.max() <= 1000 and np.min(np.linalg.det(m[..., :3])) > 0,
        "Singular, mirrored or extreme deformation",
    )
    if edit:
        require(m.shape[1] >= 2 and np.any(s[f[:, 0]] == 1), "No designated editable surface in part 1")
        require(same(m[0, 1], EYE), "Non-identity first pose of designated part")
        require(np.max(abs(singular[:, 1] - 1.0)) < 1e-4, "Designated part must be rigid")
    return v, f, s, m


def to44(x):
    z = np.zeros((*x.shape[:-2], 4, 4), dtype=np.float64)
    z[..., :3, :] = x
    z[..., 3, 3] = 1.0
    return z


class Mesh:
    def __init__(self, a, edit=False, source=False, *, raster=(H, W)):
        require(raster in ((192, 288), (180, 320)), "Unknown raster")
        self.raster = raster
        v, f, s, m = check(a, edit, source)
        self.poses = to44(m)
        g = m.shape[1]
        s = s.astype(np.int32)
        labels = s[f[:, 0]]
        order = np.argsort(s, kind="stable")
        new = np.empty(len(order), np.int32)
        new[order] = np.arange(len(order), dtype=np.int32)
        self.v = np.ascontiguousarray(v[order], np.float32)
        self.f = np.ascontiguousarray(new[f[np.argsort(labels, kind="stable")]], np.int32)
        self.offsets = np.zeros((g + 1, 2), np.int32)
        self.offsets[1:, 0] = np.bincount(s, minlength=g).cumsum()
        self.offsets[1:, 1] = np.bincount(labels, minlength=g).cumsum()

    def render(self, j, cam, focal, near, layer="all"):
        H, W = self.raster
        R = self.poses[j]
        t = np.ascontiguousarray((cam @ R)[:, :3], dtype=np.float32)
        if layer == "background":
            t[1] = np.nan
        if layer in ("target", "frozen"):
            t[0] = np.nan
            t[2:] = np.nan
            if layer == "frozen":
                t[1] = cam[:3]
        ids = np.full((2 * H, 2 * W), -1, np.int32)
        z = np.full(ids.shape, np.inf, np.float32)
        rc = tracer()(
            len(t),
            len(self.v),
            W * 2,
            H * 2,
            float(2 * focal),
            float(near),
            *(v.ctypes.data for v in (self.v, self.f, self.offsets, t, ids, z)),
        )
        require(rc == 0, "Too many screen-space samples")
        z = z[1::2, 1::2]
        ids = ids[1::2, 1::2].copy()
        return np.where(ids >= 0, z, 0.0), ids

    def delta(self, j, camera, f, z, groups):
        # Carry the same surface point, even if the next view occludes it.
        H, W = self.raster
        step = self.poses[STEP[j]] @ np.linalg.inv(self.poses[j])
        y, x = np.nonzero(groups > 0)
        d = z[y, x]
        screen = np.stack([(x + 0.75 - W / 2) / f * d, (y + 0.75 - H / 2) / f * d, d, np.ones_like(d)], 1)
        p = screen @ np.linalg.inv(camera).T
        moves = np.einsum("nij,nj->ni", step[groups[y, x], :3] - EYE, p)
        v = np.zeros((H, W, 3), np.float32)
        v[y, x] = moves
        return v

    def view(self, j, cam, f, near, edit=False):
        if not edit:
            z, g = self.render(j, cam, f, near)
            return dict(depth=z, motion=self.delta(j, cam, f, z, g))
        bg, _ = self.render(j, cam, f, near, "background")
        q, _ = self.render(j, cam, f, near, "target")
        r, _ = self.render(j, cam, f, near, "frozen")

        def composite(d):
            front = (d > 0) & ((bg == 0) | (d < bg))
            return np.where(front, d, bg), front

        z, t = composite(q)
        zz, tt = composite(r)
        return dict(depth=z, edited=bg, target=t, fixed_depth=zz, fixed_target=tt)


def evaluate(mesh, paths, edit):
    res = {}
    for vi in range(len(paths["camera"])):
        for j, cam in enumerate(paths["camera"][vi]):
            view = mesh.view(j, cam, paths["focal"][vi, j], paths["near"].item(), edit)
            for k, field in view.items():
                res.setdefault(k, []).append(field)
    return {k: np.stack(v) for k, v in res.items()}


def present(z):
    return z > 0


def match(ref, pred):
    return (ref > 0) & (pred > 0) & (np.abs(pred - ref) <= 0.05 * ref)


def ratio(x, y):
    n = float(np.count_nonzero(y)) if not np.isscalar(y) else float(y)
    return int(np.count_nonzero(x)) / n if n else None


def fscore(hit, truth, pred):
    denom = int(np.count_nonzero(truth) + np.count_nonzero(pred))
    return 2.0 * np.count_nonzero(hit) / denom if denom else None


def metrics(gt, pred, edit=False):
    a = gt["depth"].astype(float)
    b = pred["depth"]
    aok = a > 0
    bok = b > 0
    hit = match(a, b)
    out = {"depth_f05": fscore(hit, aok, bok)}
    if not edit:
        A = gt["motion"].astype(float)
        B = pred["motion"]
        speed = np.linalg.norm(A, axis=-1)
        pred_speed = np.linalg.norm(B, axis=-1)
        moving = (speed >= 0.003) & aok
        pm = (pred_speed >= 0.003) & bok
        err = np.linalg.norm(A - B, axis=-1)
        # Both motion and the underlying geometry must be correct.
        out["moving_depth_f05"] = fscore(hit & moving & pm, moving, pm)
        out["moving_flow_recall"] = ratio(moving & pm & hit & (err <= 0.001 + 0.15 * speed), moving)
        out["still_recall"] = ratio((aok & ~moving) & hit & ~pm, aok & ~moving)
    else:
        t = gt["target"]
        q = pred["target"]
        z = gt["edited"].astype(float)
        p = pred["edited"]
        frozen = gt["fixed_target"]
        s = pred["fixed_target"]
        behind = (z > 0) & t
        empty = (z == 0) & t
        uncover = match(z, p)
        isolated = t & hit & q
        out.update(
            part_f05=fscore(isolated, t, q),
            reveal_recall=ratio(behind & isolated & uncover, behind),
            revealed_air_recall=ratio(empty & isolated & (p == 0), empty),
            still_context_f05=fscore(uncover & ~t, (z > 0) & ~t, (p > 0) & ~t),
            frozen_part_f05=fscore(
                frozen & s & match(gt["fixed_depth"].astype(float), pred["fixed_depth"]), frozen, s
            ),
        )
        # A surface counts as previously observed if it reprojects consistently at *any*
        # sampled input time after carrying the same object-local point through the scene.
        if "seen" in gt:
            seen = gt["seen"]
            for name, area in [("previously_visible", seen), ("unobserved", ~seen)]:
                out[name + "_reveal"] = ratio(behind & area & isolated & uncover, behind & area)
    return out
