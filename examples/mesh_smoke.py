"""Write a single static test triangle so you can check the local mesh evaluator."""

import sys
from pathlib import Path

import numpy as np

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python examples/mesh_smoke.py smoke.npz")
    with Path(sys.argv[1]).open("xb") as f:
        np.savez(
            f,
            vertices=np.array([[-1, -1, 3], [1, -1, 3], [0, 1, 3]], np.float32),
            faces=np.array([[0, 1, 2]], np.int32),
            part=np.zeros(3, np.int32),
            poses=np.tile(np.eye(3, 4, dtype=np.float32), (8, 1, 1, 1)),
        )
