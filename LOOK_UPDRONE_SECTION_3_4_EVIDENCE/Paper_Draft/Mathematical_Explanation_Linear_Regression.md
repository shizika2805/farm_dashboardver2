# Mathematical explanation of the Look UpDrone trend calculation

The current implementation is a manually calculated **weighted simple linear regression** in `src/lib/analytics.ts`; it does not use Scikit-learn. Scikit-learn is a software library, while linear regression is the method. The project computes the line directly, so a missing `sklearn` import does not mean regression is absent.

For each observed day in the previous fourteen calendar days, `xᵢ` is the day index (0–13), `knownᵢ` is the total count of non-unknown classifications, `healthyᵢ` is the healthy count, `yᵢ = 100 × (knownᵢ−healthyᵢ)/knownᵢ` is the exact affected percentage, and `wᵢ=knownᵢ` is its sample weight. The model requires at least seven observed days.

`x̄_w=Σ(wᵢxᵢ)/Σwᵢ`, `ȳ_w=Σ(wᵢyᵢ)/Σwᵢ`

`b₁=Σ[wᵢ(xᵢ−x̄_w)(yᵢ−ȳ_w)]/Σ[wᵢ(xᵢ−x̄_w)²]`, `b₀=ȳ_w−b₁x̄_w`

`ŷ=b₀+b₁x*=ȳ_w+b₁(x*−x̄_w)`

This is the weighted least-squares line. The source computes the weighted slope at runtime and clips each future estimate to 0–100 before rounding to one decimal. It does not persist a trained model artifact or retain coefficients. The prediction is a trend in recorded affected observations, not a disease probability.

The latest live data supplied only two ampalaya observation days and one day each for chili and tomato in the fourteen-day window. These are insufficient to fit the configured forecast. A new unit test confirms the weighted arithmetic on controlled synthetic input, but real-data predictions and accuracy remain unavailable.
