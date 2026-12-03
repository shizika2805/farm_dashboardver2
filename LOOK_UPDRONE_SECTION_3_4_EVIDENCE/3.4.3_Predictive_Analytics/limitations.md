# Limitations

- Current real-account history remains below the seven observed-day minimum in the 14-day window; no real-data prediction or coefficients are available.
- No saved predictions or real-history accuracy evaluation exists. The unit test uses controlled synthetic inputs and is not accuracy evidence.
- The target is the share of recorded observations classified as affected, not calibrated disease incidence or plant-level risk.
- Observation weighting assumes `count` represents usable classified observations; it does not correct selection bias or correlated detections.
- Missing scan days remain excluded. A seven-day minimum does not guarantee regular coverage.
- The short weighted linear extrapolation assumes the recent trend continues and is clipped to 0–100.
- Weather, crop stage, GPS, field conditions, and independently confirmed ground truth are not predictors.
- Dashboard runtime behavior and real-farm performance remain unverified.
