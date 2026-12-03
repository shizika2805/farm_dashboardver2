import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ml"))
from pipeline import run_pipeline


class StubModel:
    def __init__(self, confidence=90, margin=40):
        self.result = {"crop": "tomato", "status": "disease", "confidence": confidence,
                       "class_margin": margin, "box": [0, 0, 1, 1]}

    def predict(self, _pixels):
        return self.result


class PipelineTests(unittest.TestCase):
    def setUp(self):
        self.leaf = np.zeros((32, 32, 3), dtype=np.uint8)
        self.leaf[:, :, 1] = 190
        self.models = {"tomato": StubModel()}

    def test_non_leaf_is_unknown(self):
        result, _ = run_pipeline(np.zeros_like(self.leaf), self.leaf[None], self.models, "tomato")
        self.assertEqual(result["reason"], "no_leaf")
        self.assertEqual(result["status"], "unknown")

    def test_close_class_scores_are_unknown(self):
        self.models["tomato"] = StubModel(margin=2)
        result, stages = run_pipeline(self.leaf, self.leaf[None], self.models, "tomato")
        self.assertEqual(result["reason"], "ambiguous_class")
        self.assertEqual(stages["class_margin"], 2)

    def test_clear_class_is_returned(self):
        result, _ = run_pipeline(self.leaf, self.leaf[None], self.models, "tomato")
        self.assertEqual(result["status"], "disease")
        self.assertEqual(result["crop"], "tomato")


if __name__ == "__main__":
    unittest.main()
