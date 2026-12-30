"""Run with python -m unittest discover -s tests."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))
from recommendation import recommend, allowed


class RecommendationTests(unittest.TestCase):
    def pick(self, scores, photo=None, direction=0, strength=1, side="왼얼사"):
        values = dict.fromkeys(allowed(side), 2.0)
        values.update(scores)
        info = dict(side=side, gap=0, personal=side)
        return recommend(values, info, (photo, direction, strength))

    def test_strong_lead(self):
        self.assertEqual(self.pick({10: 3.1, 20: 3.04}, 20)["custom"], 10)

    def test_near_tie(self):
        r = self.pick({10: 3.1, 20: 3.09}, 20, strength=.3)
        self.assertEqual((r["angle"], r["custom"]), (10, 20))

    def test_disabled(self):
        self.assertEqual(self.pick({10: 3.1, 20: 3.09}, 20, strength=0)["custom"], 10)

    def test_direction_cannot_override(self):
        self.assertEqual(self.pick({10: 3.1, 20: 3.09}, -20, -1)["custom"], 10)

    def test_uncertain_side(self):
        r = self.pick({10: 3.1, -20: 3.09}, direction=-1, side="비슷함")
        self.assertEqual((r["angle"], r["custom"]), (10, -20))

    def test_front_photo(self):
        self.assertEqual(self.pick({10: 3.1, 0: 3.09}, 0, side="비슷함")["custom"], 0)

    def test_no_input(self):
        self.assertEqual(self.pick({10: 3.1, 20: 3.09})["custom"], 10)
