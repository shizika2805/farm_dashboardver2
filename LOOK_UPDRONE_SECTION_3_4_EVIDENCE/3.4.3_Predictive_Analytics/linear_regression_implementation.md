# Linear regression implementation (current source)

## Scikit-learn clarification

The system does not import `sklearn.linear_model.LinearRegression`. That does not mean it lacks linear regression: `src/lib/analytics.ts` computes the line directly in TypeScript using weighted least-squares arithmetic. Scikit-learn is a convenient library, not a requirement for the method. Replacing correct least-squares arithmetic with that library would not by itself improve predictive quality or solve the shortage of historical observations. No package was added.

## Targeted improvement

The first version used rounded daily health percentages and gave every observed day equal influence, even when one day had many more classifications than another. The updated implementation keeps the daily affected percentage unrounded and weights each day by its number of known classifications (`count`). Thus a day with one classified observation contributes less than a day with many observations. At least seven observed days in the previous fourteen calendar days remain required.

For each crop and observed day, `yᵢ = 100 × (knownᵢ − healthyᵢ) / knownᵢ` and `wᵢ = knownᵢ`, where known excludes `unknown` statuses. The independent variable `xᵢ` is the calendar-day position 0–13. The implementation computes weighted means, then the weighted least-squares slope and intercept. Predictions are clipped to 0–100 and rounded to one decimal. The seven prediction dates, input data source, and broad interpretation remain unchanged.

The prediction route now labels newly persisted values `weighted-linear-trend-14d-v2`. No database schema was changed.

## Actual data and limits

The current live database still has too little recent non-demo history to fit this model: ampalaya has two observed days; sili and kamatis have one each, versus the seven-day minimum. No actual coefficients or predicted value can therefore be shown. The predictions table had zero rows at inspection. The code-level change is covered by a deterministic unit test, but this does not measure real-world predictive accuracy.

The weighted calculation assumes `count` represents the number of classified observations contributing to each daily rate. It cannot correct biased camera sampling, systematic model errors, or correlated detections. It remains a short-term trend indicator, not a validated disease-risk forecast.
