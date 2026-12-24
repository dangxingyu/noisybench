#!/usr/bin/env python3
from pathlib import Path
import runpy, sys

sys.dont_write_bytecode = True
base = Path(__file__).resolve().parent / "benchmark"
sys.path.insert(0, str(base))
if __name__ == "__main__":
    runpy.run_path(str(base / "bench.py"), run_name="__main__")
else:
    api = runpy.run_path(str(base / "bench.py"), run_name="noisybench_v49")
    Bank = api["Bank"]
    cli = api["cli"]
