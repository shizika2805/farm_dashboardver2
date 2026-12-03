# Algorithm and Model Design

## 1. System overview

Look UpDrone has two alternative image-inference services and a separate scan-history forecasting algorithm. The image services implement the same web API contract, and the web application calls the service configured by `MODEL_SERVER_URL`. Therefore, the source contains both YOLOv8 and TFLite implementations, but the active image model is determined by runtime configuration and is not established by source code alone.

```text
Camera image
    ↓
Web application → /api/detect → configured model service
                                  ├─ YOLOv8 detector
                                  └─ TFLite crop classifier
    ↓
Validated crop/status/confidence result → dashboard and scan history

Recorded scan history → weighted linear trend → 7-day outlook
```

## 2. Image-model alternatives

### 2.1 YOLOv8 object detector

The YOLO service is implemented in `ml/serve.py` and loads the weights at `ml/weights/best.pt` by default (overridable with `MODEL_PATH`). It decodes the submitted image and runs the Ultralytics detector at the configured image size (`MODEL_IMGSZ`, default 640). Each detected class name is mapped to a crop and a health status. Crop identity is taken from the class label when present; generic health labels can use the farmer-selected crop as context.

The detector uses the request confidence as its final threshold. Candidate detections are initially requested at the lower of that threshold and `MIN_CONF` (default 0.50). Results identified using selected-crop context have an additional minimum threshold (`SELECTED_MIN_CONF`, default 0.60). The service then rejects invalid boxes and applies a leaf-region heuristic using green-pixel fraction, glare, and image texture. Accepted detections return normalized bounding boxes with crop, status, confidence, and, for non-healthy classes, the class label as the disease value.

### 2.2 TFLite crop classifiers

The alternative service is `ml/serve_classifiers.py`. It loads three separate MobileNetV2 TFLite classifiers: bitter gourd, chili, and tomato. Their model files and class-to-status mappings are under `ml/models/`. Each submitted image is converted to RGB and resized to 224 × 224 pixels before inference. A classifier returns the highest-scoring class, which is mapped to healthy, disease, or pest.

The preprocessing and decision rules are implemented in `ml/pipeline.py`:

1. Calculate the share of image pixels matching the green-pixel heuristic. Return `unknown` if it is below `LEAF_MIN_FRACTION` (default 0.10).
2. If the farmer selected a crop, run only that crop's classifier. Return `unknown` if confidence is below `HEALTH_MIN_CONFIDENCE` (default 50%) or the top class is not sufficiently separated from the runner-up (`CLASS_MIN_MARGIN`, default 8 percentage points).
3. If “all crops” is selected, run each crop-specific classifier and compare their top scores. Require the leading score to meet `CROP_MIN_CONFIDENCE` (default 60%) and exceed the next score by `CROP_MIN_MARGIN` (default 10 points). This cross-model crop guess is experimental because scores from separately trained models may not be comparable.
4. Return the winning class and a full-frame box. This classifier does not localize a diseased region.

Both image approaches can return an unknown result when screening or confidence checks fail. Their confidence values are model scores and should not be interpreted as measured field accuracy.

## 3. Weighted linear-trend forecast

The seven-day outlook is a separate algorithm implemented in `src/lib/analytics.ts`; it does not use image pixels or the image-model weights. For each crop, it groups scan counts by local calendar day over the trailing 14-day window. Unknown classifications are excluded. For each observed day \(i\):

- \(known_i\): count of healthy, wilting, disease, and pest observations
- \(healthy_i\): count of healthy observations
- \(y_i = 100(known_i - healthy_i)/known_i\): affected-observation percentage
- \(w_i = known_i\): observation-count weight
- \(x_i\): calendar-day position in the 14-day window, from 0 to 13

The system requires at least seven distinct observed days for a crop. It calculates weighted means and a weighted least-squares slope:

\[
\bar{x}_w = \frac{\sum_i w_i x_i}{\sum_i w_i}, \qquad
\bar{y}_w = \frac{\sum_i w_i y_i}{\sum_i w_i}
\]

\[
b_1 = \frac{\sum_i w_i(x_i-\bar{x}_w)(y_i-\bar{y}_w)}
{\sum_i w_i(x_i-\bar{x}_w)^2}
\]

For each forecast day at position \(x^*\), the estimate is:

\[
\hat{y}(x^*) = \bar{y}_w + b_1(x^*-\bar{x}_w)
\]

The implementation clips estimates to 0–100% and rounds them to one decimal place. The normal outlook covers seven future dates. Saved snapshots are labeled `weighted-linear-trend-14d-v2`; later matching scan outcomes can be compared using mean absolute error. Such comparisons require saved forecasts and subsequent known observations.

The forecast describes a projected percentage of recorded observations classified as affected. It is not a probability that a plant is diseased, and it does not use weather, crop stage, GPS, or other environmental predictors. Missing scan days are not treated as healthy days.

## 4. Data flow and interpretation

The web application sends an image, selected crop, and confidence setting to `/api/detect`. The application forwards the request to its configured model service, validates returned detection fields, and can persist scan results in the farm history. The predictions API independently reads the signed-in user's scan history, applies the trend algorithm when enough observations exist, and stores dated forecast snapshots.

The YOLO and TFLite routes are alternative image-model designs, not stages that are necessarily chained together. The trend algorithm consumes saved scan records rather than raw images. A successful model-service health check or a generated trend line does not by itself demonstrate image-classification accuracy or forecast accuracy.

## 5. Evidence and limitations

The repository includes both image-model service implementations, the YOLO weight file, three TFLite model files, class-label mappings, and deterministic tests for forecast arithmetic and the minimum-observation rule. Unit tests, TypeScript type checking, and the production build passed during the source review. These checks verify software behavior and buildability; they do not establish held-out classification metrics, field performance, or forecast accuracy. The service selected by the current runtime configuration and any real-world model performance require separate runtime and dataset evaluation.

## 6. Source files

- YOLOv8 service: `ml/serve.py`
- YOLOv8 weights: `ml/weights/best.pt`
- TFLite service: `ml/serve_classifiers.py`
- TFLite inference flow: `ml/pipeline.py`
- TFLite models and label map: `ml/models/`
- Forecast calculations: `src/lib/analytics.ts`
- Forecast API and saved snapshots: `src/app/api/predictions/route.ts`
- Forecast tests: `tests/analytics.test.ts`
