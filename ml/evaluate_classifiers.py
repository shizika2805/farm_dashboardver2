#!/usr/bin/env python3
"""Evaluate the deployed TFLite classifiers on labeled held-out images.

Folder layout: testset/<crop>/<exact-label-from-*_labels.json>/image.jpg
Optional negatives: testset/negative/image.jpg
Run: python ml/evaluate_classifiers.py testset
Use plants/days excluded from training. Unknown/abstained results count as misses.
"""
import sys
from collections import Counter, defaultdict
from pathlib import Path

import numpy as np
from PIL import Image, UnidentifiedImageError

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
from pipeline import run_pipeline
from serve_classifiers import MODELS

IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp"}


def read_image(path):
    try:
        with Image.open(path) as image:
            rgb = np.asarray(image.convert("RGB").resize((224, 224), Image.Resampling.BILINEAR), dtype=np.uint8)
        return rgb
    except (OSError, UnidentifiedImageError):
        return None


def predict(rgb, crop):
    model = MODELS[crop]
    detection, _ = run_pipeline(rgb, rgb.astype(np.float32)[None], {crop: model}, crop)
    return detection


def image_files(folder):
    return sorted(path for path in folder.rglob("*") if path.is_file() and path.suffix.lower() in IMAGE_SUFFIXES)


def main():
    root = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "testset"
    if not root.is_dir():
        raise SystemExit(f"Test image folder not found: {root}")
    class_matrix = defaultdict(Counter)
    status_matrix = defaultdict(Counter)
    class_count = class_correct = known_predictions = total_images = 0

    for crop, model in MODELS.items():
        crop_dir = root / crop
        if not crop_dir.is_dir():
            print(f"{crop}: no labeled test folder")
            continue
        for class_dir in sorted(path for path in crop_dir.iterdir() if path.is_dir()):
            if class_dir.name not in model.labels:
                print(f"Skipping label not present in {crop} model: {class_dir.name}")
                continue
            true_status = model.classes[class_dir.name]["status"]
            for path in image_files(class_dir):
                rgb = read_image(path)
                if rgb is None:
                    print(f"Unreadable image: {path}")
                    continue
                result = predict(rgb, crop)
                predicted_class = result.get("class_name", "unknown") if result["status"] != "unknown" else "unknown"
                predicted_status = result["status"]
                class_matrix[class_dir.name][predicted_class] += 1
                status_matrix[true_status][predicted_status] += 1
                class_count += 1
                total_images += 1
                known_predictions += predicted_class != "unknown"
                class_correct += predicted_class == class_dir.name

    print("\nTFLite exact-class results")
    labels = sorted(class_matrix)
    predictions = sorted({value for row in class_matrix.values() for value in row})
    if class_count:
        print(f"Exact class accuracy: {class_correct}/{class_count} = {class_correct / class_count:.1%}")
        print(f"Known-result coverage: {known_predictions}/{class_count} = {known_predictions / class_count:.1%}")
        print("Per-class precision / recall / F1 / support")
        scores = []
        for label in labels:
            tp = class_matrix[label][label]
            predicted = sum(row[label] for row in class_matrix.values())
            support = sum(class_matrix[label].values())
            precision = tp / predicted if predicted else 0.0
            recall = tp / support if support else 0.0
            f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
            scores.append(f1)
            print(f"  {label}: {precision:.3f} / {recall:.3f} / {f1:.3f} / {support}")
        print(f"Macro-F1: {sum(scores) / len(scores):.3f}" if scores else "Macro-F1: unavailable")
        print("\nClass confusion matrix (rows=true, columns=predicted)")
        print(f"{'':38}" + "".join(f"{label[:16]:>18}" for label in predictions))
        for label in labels:
            print(f"{label[:38]:38}" + "".join(f"{class_matrix[label][pred]:18}" for pred in predictions))
    else:
        print("No labeled class images were evaluated.")

    statuses = ["healthy", "wilting", "disease", "pest"]
    if status_matrix:
        print("\nStatus confusion matrix (rows=true, columns=predicted)")
        print(f"{'':12}" + "".join(f"{status:>12}" for status in statuses + ["unknown"]))
        for status in statuses:
            print(f"{status:12}" + "".join(f"{status_matrix[status][pred]:12}" for pred in statuses + ["unknown"]))

    negative_dir = root / "negative"
    negative_images = image_files(negative_dir) if negative_dir.is_dir() else []
    false_positives = attempts = 0
    for path in negative_images:
        rgb = read_image(path)
        if rgb is None:
            continue
        for crop in MODELS:
            result = predict(rgb, crop)
            attempts += 1
            false_positives += result["status"] != "unknown"
    if attempts:
        print(f"False-positive rate on negative images: {false_positives}/{attempts} = {false_positives / attempts:.1%}")
    else:
        print("No negative photos evaluated; add testset/negative/ to measure false alarms.")
    if total_images:
        print("Scores describe this held-out folder only; they do not guarantee field accuracy.")


if __name__ == "__main__":
    main()
