"""Mesh score accounting without the media pack or C++ compiler."""

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from bench import Bank
from benchmark.harness.geometry_native.mesh_eval import SAMPLE_COUNT, STEP


class WorldReports(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bank = Bank()

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.base = Path(tmp.name)

    def test_sample_indices_are_scene_specific(self):
        self.assertEqual(SAMPLE_COUNT, 8)
        self.assertEqual(STEP.tolist(), [1, 2, 3, 4, 5, 6, 7, 6])
        for lab in self.bank.mesh:
            q = self.bank.get(lab)
            with self.subTest(label=lab):
                self.assertEqual(len(q["frames"]), SAMPLE_COUNT)
                self.assertEqual(q["frames"], sorted(set(q["frames"])))
                self.assertEqual(q["frames"][0], 0)
                self.assertEqual(q["frames"][-1], q["input"]["frames"] - 1)
        self.assertEqual(self.bank.get("3D-H04")["frames"], [0, 33, 72, 108, 147, 183, 221, 263])

    def test_missing_and_complete(self):
        names = self.bank.mesh
        self.assertEqual(len(names), 9)
        (self.base / (names[0] + ".npz")).touch()
        keys = (
            "moving_depth_f05_heldout",
            "moving_flow_recall_heldout",
            "still_recall_heldout",
            "depth_f05_heldout",
        )

        def mock_score(label, path):
            self.assertEqual(label, path.stem)
            i = names.index(label)
            return dict.fromkeys(keys, i / 8) | {keys[0]: None if i == 0 else i / 8}

        with patch.object(self.bank, "score_world", side_effect=mock_score):
            partial = self.bank.worlds(self.base)
            self.assertEqual(partial["submitted"], 1)
            self.assertEqual(partial["missing"], sorted(names[1:]))
            self.assertNotIn("macro", partial)
            subset = self.bank.worlds(self.base, ids=[names[0]])
            self.assertEqual(subset["valid_scenes"][keys[0]], 0)
            self.assertIsNone(subset["macro"][keys[0]])
            for label in names[1:]:
                (self.base / (label + ".npz")).touch()
            full = self.bank.worlds(self.base)
            self.assertEqual(full["missing"], [])
            self.assertEqual(full["valid_scenes"][keys[0]], 8)
            self.assertAlmostEqual(full["macro"][keys[0]], 4.5 / 8)
            self.assertAlmostEqual(full["macro"][keys[1]], 0.5)
            with self.assertRaisesRegex(ValueError, "unexpected or duplicate"):
                self.bank.worlds(self.base, ids=[names[0]])

    def test_duplicate_file_for_same_label(self):
        name = self.bank.mesh[0]
        for stem in (name, self.bank.index[name]["id"]):
            (self.base / (stem + ".npz")).touch()
        with self.assertRaisesRegex(ValueError, "unexpected or duplicate"):
            self.bank.worlds(self.base)
