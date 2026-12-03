# Model variables and coefficients

| Variable | Actual meaning | Data type / units | Source |
|---|---|---|---|
| `xᵢ` | Calendar-day position in previous 14 days, 0–13 | Integer day index | Date positions in `predictionSeries` |
| `knownᵢ` | Count of healthy, wilting, disease, and pest observations that day | Integer observations | `crop_scans.count`, excluding unknown statuses |
| `healthyᵢ` | Count classified healthy that day | Integer observations | `crop_scans.count` |
| `yᵢ` | Exact affected observation percentage, `100 × (knownᵢ−healthyᵢ)/knownᵢ` | Number, percentage points | Aggregated non-unknown scan classifications |
| `wᵢ` | Day sample weight, equal to `knownᵢ` | Positive count | Same historical scan rows |
| `b₁` | Weighted trend slope | Percentage points per day index | Calculated at runtime |
| `b₀` | Implied intercept, `ȳ_w−b₁x̄_w` | Percentage points | Calculated algebraically, not stored |
| `x*` | Future day position | Integer-like day index | Forecast date offset |
| `ŷ` | Estimated affected-observation percentage | 0–100, rounded to 0.1 | Forecast arithmetic |

There are no multiple crop/weather predictors. The code does not use image features, GPS, weather, growth stage, or model weights. Inputs come from the signed-in user's historical scans.

The latest live 14-day window contained these actual daily inputs: ampalaya `(x=9, y=100%)` and `(x=10, y=77%)`; chili `(x=9, y=100%)`; tomato `(x=9, y=100%)`. All are below the required seven observed days per crop. Consequently no eligible coefficients/intercept or forecast output exists for these current records.
