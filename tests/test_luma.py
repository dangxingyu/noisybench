"""v49 grey-raster controls, including a Linux-vs-macOS regression."""

from hashlib import sha256
import unittest

import cv2
import numpy as np
from benchmark.harness import suite
from benchmark.harness.media import png
from bench import Bank


class LumaTests(unittest.TestCase):
    def test_limited_range_is_scoped(self):
        bank = Bank()
        expected = {bank.get(f"M{n:02d}")["input"]["sha256"] for n in range(1, 41)}
        self.assertEqual(suite._limited_range_clips(), expected)
        self.assertEqual(len(expected), 40)
        self.assertNotIn(bank.get("B28")["input"]["sha256"], expected)

    def test_neutral_ramp(self):
        ramp = np.arange(256, dtype=np.uint8)[None, :]
        gray = cv2.LUT(ramp, suite._GRAY)
        self.assertTrue(np.all(np.diff(gray.astype(int)) >= 0))
        self.assertEqual(
            gray[0, [0, 16, 50, 55, 92, 113, 237, 255]].tolist(), [0, 0, 38, 44, 87, 111, 255, 255]
        )

    def test_m01_reference_when_installed(self):
        bank = Bank()
        item = bank.get("M01")
        meta = item["input"]
        path = suite.BANK / "clips" / meta["clip"]
        if not path.exists():
            self.skipTest("Run fetch.py full for the M01 integration test")
        level = cv2.getLogLevel()
        samples = [suite.raw_video(path, meta) for _ in range(2)]
        try:
            for stream in samples:
                frame = next(stream)
                self.assertEqual(
                    sha256(frame.tobytes()).hexdigest(),
                    "4c3df2ab8753e6721d3c28437a18674b45489236be42f543bcc52cf07c0aa737",
                )
                self.assertEqual(
                    sha256(png(frame)).hexdigest(),
                    "81682e68bf67f7ec1c2dacd01b9ee554f0bc465f60d8674b3d157091ca55c07f",
                )
        finally:
            for stream in samples:
                stream.close()
        self.assertEqual(cv2.getLogLevel(), level)
