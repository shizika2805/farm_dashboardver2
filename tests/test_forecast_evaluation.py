import sys
import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ml"))
from evaluate_forecast import load, predict


class ForecastEvaluationTests(unittest.TestCase):
    def test_requires_seven_observed_days(self):
        issue = date(2025, 2, 1)
        history = {issue - timedelta(days=14 - i): [2, 1] for i in range(6)}
        self.assertIsNone(predict(history, issue, issue))

    def test_prediction_uses_only_available_prior_days_and_is_bounded(self):
        issue = date(2025, 2, 1)
        history = {issue - timedelta(days=14 - i): [10, i] for i in range(7)}
        value = predict(history, issue, issue)
        self.assertIsNotNone(value)
        self.assertGreaterEqual(value, 0)
        self.assertLessEqual(value, 100)

    def test_loader_ignores_unknown_classes(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "scans.csv"
            path.write_text(
                "Date,Crop,Classification,Observations\n"
                "2025-01-01T12:00:00Z,Tomato,Healthy,2\n"
                "2025-01-01T13:00:00Z,Tomato,Unknown,1\n",
                encoding="utf-8",
            )
            result = load(path)
        self.assertEqual(result["tomato"][date(2025, 1, 1)], [2, 0])


if __name__ == "__main__":
    unittest.main()
