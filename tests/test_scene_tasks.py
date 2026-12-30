"""Test the scene extension using synthetic predictions and a stub rater."""
import io
import json
import unittest
from collections import Counter

import numpy as np

import scene_tasks as t


class SceneTasks(unittest.TestCase):
    def test_coverage(self):
        rows = [r for r in t.TASKS.values() if r["kind"] == "qa"]
        self.assertEqual(len(set(r["group"] for r in rows)), 75)
        self.assertEqual(Counter(r["area"] for r in rows),
                         dict(scene=29, cartoon=10, basic=28, meme=8))
        self.assertEqual(len(set(r["scene"] for r in rows if r["area"] == "scene")), 29)
        self.assertNotRegex(json.dumps(t.DATA, ensure_ascii=False), "[一-龥]")
        for r in rows:
            self.assertEqual(len(r["facts"]), 3)
            self.assertTrue(all(isinstance(f,str) and f.strip() for f in r["facts"]))
            self.assertNotIn("key",r)

    def test_motion(self):
        rows = [r for r in t.TASKS.values() if r["kind"] == "camera"]
        self.assertEqual(sorted(Counter(r["key"] for r in rows).values()), [6,6,7,7])
        for r in rows:
            tracks = np.array(r["paths"])
            self.assertEqual(tracks.shape,(4, r["stop"]-r["start"], 2))
            self.assertFalse(tracks[:,0].any())
            self.assertEqual(len(set(map(tuple, tracks[:,-1]))),4)
            speed = np.linalg.norm(np.diff(tracks,axis=1),axis=2)
            self.assertTrue(np.allclose(speed, speed[:1]))
        gold = {r["id"]:dict(answer=r["key"]) for r in rows}
        self.assertEqual(t.score(rows,gold,None,io.StringIO())["score"],1)
        self.assertEqual(t.score(rows,{},None,io.StringIO())["score"],0)

    def test_blind_judge(self):
        row = t.TASKS["DESC-U02"]
        def stub(instructions, message, images):
            self.assertEqual(images,[])
            self.assertEqual(set(json.loads(message)),{"facts","candidate"})
            self.assertNotIn("DESC-U02",message)
            self.assertNotIn("secret-model",message)
            return json.dumps(dict(evidence=["a taxi","approaches",None]))
        result = t.score([row], {"DESC-U02":dict(answer="a taxi approaches",model="secret-model")},
                         stub, io.StringIO())
        self.assertEqual(result["score"],2/3)
        self.assertEqual(result["components"],[1,1,0])
        self.assertEqual(t.score([row],{},stub,io.StringIO())["score"],0)

    def test_no_silent_judgment_failure(self):
        for invalid in ("{}", "not JSON", '{"evidence":[null,null,"invented"]}',
                        '{"evidence":[1,0,0]}', '{"evidence":[" "," "," "]}'):
            with self.assertRaises(ValueError):
                t.parse_grade(invalid,"a taxi turns")
        out = io.StringIO()
        with self.assertRaises(ValueError):
            t.score([t.TASKS["DESC-U02"]], {"DESC-U02":dict(answer="a taxi turns")},
                    lambda *_: "{}",out)
        self.assertEqual(json.loads(out.getvalue())["status"], "review")


if __name__ == "__main__":
    unittest.main()
