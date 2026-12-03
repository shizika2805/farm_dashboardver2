#!/usr/bin/env python3
"""Measure detection accuracy on your own labelled photos (runs the real model + leaf filter).

Folder layout (jpg/jpeg/png):
  testset/<crop>/<class-name>/photo.jpg  crop = tomato | chili | bitter-gourd
                                         class-name = exact YOLO label (see model.names)
  Status folders (healthy/wilting/pest/disease) are also accepted, but only
  measure broad status accuracy, not whether the disease name is correct.
  testset/negative/photo.jpg             photos that must give NO detection (glare, wall, soil, hands...)

Run:  python ml/evaluate.py testset [conf]        (conf = 0-100, default 50)
Keep these photos OUT of training, and from different plants than the training photos.
"""
import sys
from collections import Counter, defaultdict
from pathlib import Path

import cv2

sys.path.insert(0, str(Path(__file__).resolve().parent))
from serve import classify_label, looks_like_leaf, model  # same model + filter the app uses

STATUSES = ["healthy", "wilting", "pest", "disease"]
root = Path(sys.argv[1] if len(sys.argv) > 1 else "testset")
conf = float(sys.argv[2]) / 100 if len(sys.argv) > 2 else 0.50
IMG = {".jpg", ".jpeg", ".png"}


def predict(path, crop):
    """Highest-confidence detection that survives the leaf filter, or None."""
    image = cv2.imread(str(path))
    if image is None:
        return "unreadable"
    result = model.predict(image, conf=conf, imgsz=640, device="cpu", verbose=False)[0]
    best = None
    for box in (result.boxes if result.boxes is not None else []):
        x1, y1, x2, y2 = [max(0.0, min(1.0, float(v))) for v in box.xyxyn[0].tolist()]
        if x2 <= x1 or y2 <= y1 or not looks_like_leaf(image, x1, y1, x2, y2):
            continue
        info = classify_label(model.names[int(box.cls.item())], crop)
        c = float(box.conf.item())
        if best is None or c > best[0]:
            best = (c, model.names[int(box.cls.item())], info)
    return best


def main():
    cm = defaultdict(Counter)            # true status -> predicted status
    class_cm = defaultdict(Counter)       # exact true YOLO class -> predicted class
    class_total = class_correct = 0
    crop_hits = crop_total = 0
    neg_total = neg_fp = 0
    for crop_dir in sorted(p for p in root.iterdir() if p.is_dir()):
        if crop_dir.name == "negative":
            for f in crop_dir.iterdir():
                if f.suffix.lower() in IMG:
                    neg_total += 1
                    neg_fp += predict(f, "all") not in (None, "unreadable")
            continue
        for st_dir in sorted(p for p in crop_dir.iterdir() if p.is_dir()):
            true_class = st_dir.name
            exact_class = true_class in model.names.values()
            if not exact_class and true_class not in STATUSES:
                print("skipping folder (not a status):", st_dir)
                continue
            for f in st_dir.iterdir():
                if f.suffix.lower() not in IMG:
                    continue
                r = predict(f, crop_dir.name)
                if r == "unreadable":
                    continue
                pred = "none" if r is None else r[2]["status"]
                if exact_class:
                    pred_class = "none" if r is None else r[1]
                    class_cm[true_class][pred_class] += 1
                    class_total += 1
                    class_correct += pred_class == true_class
                    true_status = classify_label(true_class, crop_dir.name)["status"]
                    cm[true_status][pred] += 1
                else:
                    cm[true_class][pred] += 1
                if r is not None:
                    crop_total += 1
                    crop_hits += r[2]["crop"] == crop_dir.name
    cols = STATUSES + ["none"]
    print("\nConfusion matrix (rows = true status, columns = predicted)")
    print(f"{'':10}" + "".join(f"{c:>10}" for c in cols))
    for t in STATUSES:
        print(f"{t:10}" + "".join(f"{cm[t][c]:>10}" for c in cols))
    print("\nPer status          precision   recall   images")
    f1s = []
    for s in STATUSES:
        tp = cm[s][s]
        n = sum(cm[s].values())
        pred_n = sum(cm[t][s] for t in STATUSES)
        p = tp / pred_n if pred_n else 0.0
        r = tp / n if n else 0.0
        if n:
            f1s.append(2 * p * r / (p + r) if p + r else 0.0)
        print(f"{s:18}{p:10.2f}{r:9.2f}{n:9}")
    total = sum(sum(v.values()) for v in cm.values())
    correct = sum(cm[s][s] for s in STATUSES)
    if total:
        print(f"\nStatus accuracy: {correct}/{total} = {correct / total:.1%}   macro-F1: {sum(f1s) / len(f1s):.2f}")
    if class_total:
        print(f"Exact disease/class accuracy: {class_correct}/{class_total} = {class_correct / class_total:.1%}")
        print("\nExact class confusion (true rows -> predicted columns)")
        labels = sorted(class_cm)
        predicted_labels = sorted({label for row in class_cm.values() for label in row})
        print(f"{'':32}" + "".join(f"{label[:14]:>16}" for label in predicted_labels))
        for true_label in labels:
            print(f"{true_label[:32]:32}" + "".join(f"{class_cm[true_label][label]:16}" for label in predicted_labels))
    missed = sum(cm[t]["none"] for t in STATUSES)
    if total:
        print(f"Real leaves with no detection: {missed}/{total}")
    if crop_total:
        print(f"Crop identity correct (when detected): {crop_hits}/{crop_total} = {crop_hits / crop_total:.1%}")
    if neg_total:
        print(f"False positives on negatives: {neg_fp}/{neg_total} = {neg_fp / neg_total:.1%}")
    else:
        print("No negative photos found: add testset/negative/ to measure false alarms.")


main()
