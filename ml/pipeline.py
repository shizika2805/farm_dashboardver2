"""Preprocessing and decision flow for the TFLite image classifiers.

  Camera frame -> green-pixel screening -> selected crop's image classifier -> confidence threshold

The screen is a color heuristic, not a trained leaf detector. Select the crop
before using these classifiers. In "all crops" mode, the fallback compares
separately trained crop-model scores as an experimental crop guess; those scores
are not calibrated against one another and must not be treated as a verified
crop identification. The classifier returns a full-frame box, not a localized
disease region. GPS, evidence storage, history, and trends are handled by the web app.
"""
import os
import numpy as np

LEAF_MIN_FRACTION = float(os.getenv("LEAF_MIN_FRACTION", "0.10"))   # share of pixels that must look like a plant
CROP_MIN_CONFIDENCE = float(os.getenv("CROP_MIN_CONFIDENCE", "60"))  # best crop model must be at least this sure (0-100)
CROP_MIN_MARGIN = float(os.getenv("CROP_MIN_MARGIN", "10"))          # ...and beat the next crop by this many points
HEALTH_MIN_CONFIDENCE = float(os.getenv("HEALTH_MIN_CONFIDENCE", "50"))  # server-side floor; the app applies its own setting too
CLASS_MIN_MARGIN = float(os.getenv("CLASS_MIN_MARGIN", "8"))  # top class must beat runner-up by this many percentage points
FULL_FRAME_BOX = [0.02, 0.02, 0.96, 0.96]


def plant_fraction(rgb_uint8: np.ndarray) -> float:
    """Share of pixels that look like leaf: green or yellow-green, or the brown/yellow of a diseased leaf next to green."""
    x = rgb_uint8.astype("float32") / 255.0
    r, g, b = x[..., 0], x[..., 1], x[..., 2]
    mx, mn = x.max(axis=-1), x.min(axis=-1)
    saturated = (mx - mn) > 0.12 * np.maximum(mx, 1e-6)
    green = (g >= r * 0.98) & (g > b * 1.08) & saturated & (mx > 0.10)
    return float(green.mean())


def unknown(reason: str, confidence: float = 0.0):
    return {"crop": "unknown", "status": "unknown", "confidence": round(confidence, 1), "box": FULL_FRAME_BOX, "reason": reason}


def run_pipeline(rgb_uint8: np.ndarray, pixels_for_models: np.ndarray, models: dict, crop_hint: str = "all"):
    """models: {crop: object with .predict(pixels) -> detection dict}. Returns (detection, stages)."""
    stages = {}
    # Leaf detection -> Valid leaf?
    fraction = plant_fraction(rgb_uint8)
    stages["leaf_fraction"] = round(fraction, 3)
    if fraction < LEAF_MIN_FRACTION:
        return unknown("no_leaf"), stages

    # When the farmer selects a crop, use only its crop-specific classifier.
    # Softmax scores from separately trained models are not directly comparable,
    # so comparing all three can confidently assign the wrong crop.
    if crop_hint in models:
        detection = models[crop_hint].predict(pixels_for_models)
        stages["crop_source"] = "farmer selection"
        stages["selected_crop_confidence"] = detection["confidence"]
        if detection["confidence"] < HEALTH_MIN_CONFIDENCE:
            return unknown("low_confidence", detection["confidence"]), stages
        stages["class_margin"] = detection.get("class_margin")
        if detection.get("class_margin", 100) < CLASS_MIN_MARGIN:
            return unknown("ambiguous_class", detection["confidence"]), stages
        return detection, stages

    # With no crop selected, the current classifier approach compares separate
    # models as an experimental crop guess. That is weaker than a trained crop
    # recognizer and should not be considered a verified crop ID.
    # Crop recognition -> Which crop?
    answers = {crop: model.predict(pixels_for_models) for crop, model in models.items()}
    ranked = sorted(answers.values(), key=lambda a: a["confidence"], reverse=True)
    best = ranked[0]
    second = ranked[1]["confidence"] if len(ranked) > 1 else 0.0
    stages["crop_scores"] = {crop: a["confidence"] for crop, a in answers.items()}
    if best["confidence"] < CROP_MIN_CONFIDENCE or best["confidence"] - second < CROP_MIN_MARGIN:
        return unknown("crop_not_clear", best["confidence"]), stages

    # Health classification (that crop's model) -> Confidence and validation -> Health status
    if best["confidence"] < HEALTH_MIN_CONFIDENCE:
        return unknown("low_confidence", best["confidence"]), stages
    stages["class_margin"] = best.get("class_margin")
    if best.get("class_margin", 100) < CLASS_MIN_MARGIN:
        return unknown("ambiguous_class", best["confidence"]), stages
    return {k: v for k, v in best.items()}, stages
