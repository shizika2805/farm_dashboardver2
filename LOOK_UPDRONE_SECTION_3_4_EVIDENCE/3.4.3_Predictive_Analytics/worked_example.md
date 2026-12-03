# Worked example

A numerical prediction cannot be produced from the current live database because the model requires at least seven observed days per crop in the trailing fourteen-day window. The read-only query found only two ampalaya days and one day each for chili and tomato. The predictions table had zero rows. No coefficients or predicted values are reported.

The available ampalaya inputs illustrate the limitation: `x=9, y=100%` on 2026-11-26 (21 known observations, zero healthy) and `x=10, y=77%` on 2026-11-27 (120 known observations, 28 healthy). Chili had one day `(x=9,y=100%)` with 8 known observations; tomato had one day `(x=9,y=100%)` with 10 known observations. Since the minimum is not met, calculating coefficients or extrapolating would contradict the implemented eligibility rule. These are stored classifications, not independently verified ground truth.
