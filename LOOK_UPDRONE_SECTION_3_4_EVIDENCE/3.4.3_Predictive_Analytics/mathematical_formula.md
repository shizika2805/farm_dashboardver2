# Mathematical formula used by the current source

The updated implementation uses weighted simple linear regression, calculated directly in TypeScript (not through Scikit-learn). For the observed crop-day samples `i = 1…n` in the previous fourteen calendar days (`n ≥ 7`):

`yᵢ = 100 × (knownᵢ − healthyᵢ) / knownᵢ`

`wᵢ = knownᵢ`

`x̄_w = Σᵢ(wᵢxᵢ) / Σᵢwᵢ` and `ȳ_w = Σᵢ(wᵢyᵢ) / Σᵢwᵢ`

`b₁ = Σᵢ[wᵢ(xᵢ−x̄_w)(yᵢ−ȳ_w)] / Σᵢ[wᵢ(xᵢ−x̄_w)²]`

`b₀ = ȳ_w − b₁x̄_w`

`ŷ(x*) = b₀ + b₁x* = ȳ_w + b₁(x*−x̄_w)`

Here, `xᵢ` is the calendar-day index from 0 to 13; `knownᵢ` is the total count of healthy, wilting, disease, and pest classifications on that day; `healthyᵢ` is the healthy count; `yᵢ` is the exact affected percentage before display rounding; `wᵢ` is the known-observation count used as a sample weight; `b₁` is the weighted slope in percentage points per day; `b₀` is the implied intercept; and `x*` is a future day index. Unknown classifications are omitted from both `knownᵢ` and `healthyᵢ`.

The code computes the weighted slope and evaluates the line in centered form; it does not retain coefficients as a trained model artifact. It clips predictions to [0,100] and rounds the returned values to one decimal. These values are estimated percentages of recorded affected observations, not calibrated disease probabilities.
