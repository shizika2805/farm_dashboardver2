# Prediction testing

The live data sufficiency check found too few days per crop for a production-data forecast and zero saved snapshots. No predictions API request was made because that endpoint writes or updates forecast rows.

A deterministic unit test was added for the updated weighted calculation using controlled synthetic inputs: six days with 100 healthy observations each and one day with a single disease observation. It verifies that the seven-day line is generated and the seven-day projection is 2.2%, showing that the lower-volume day has less influence. This unit check confirms arithmetic behavior only; it does not represent a project record, demonstrate the live dashboard, or measure predictive accuracy.

The application still needs at least seven observed days per crop before it can produce a value. Saved-forecast MAE evaluation remains possible only after forecasts and later matching observations exist.
