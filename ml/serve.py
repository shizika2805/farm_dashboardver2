import base64
import binascii
import os
from pathlib import Path

import cv2
import numpy as np
import uvicorn
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from ultralytics import YOLO

PROJECT_DIR = Path(__file__).resolve().parent.parent

MODEL_PATH = Path(
    os.getenv("MODEL_PATH", str(PROJECT_DIR / "ml/weights/best.pt"))
)

TOKEN = os.getenv("MODEL_SERVER_TOKEN", "")
HOST = os.getenv("HOST", "127.0.0.1")
PORT = int(os.getenv("PORT", "8001"))

CROPS = {"bitter-gourd", "chili", "tomato"}
GREEN_MIN = float(os.getenv("GREEN_MIN", "0.25"))
GLARE_MAX = float(os.getenv("GLARE_MAX", "0.30"))
TEXTURE_MIN = float(os.getenv("TEXTURE_MIN", "15"))
MIN_CONF = float(os.getenv("MIN_CONF", "0.50"))
SELECTED_MIN_CONF = float(os.getenv("SELECTED_MIN_CONF", "0.60"))
MODEL_IMGSZ = int(os.getenv("MODEL_IMGSZ", "640"))

if not MODEL_PATH.is_file():
    raise SystemExit(f"YOLO model not found: {MODEL_PATH}")

print(f"Loading YOLO model: {MODEL_PATH}")
model = YOLO(str(MODEL_PATH))
print(f"YOLO model ready: {len(model.names)} classes")

app = FastAPI(title="Upland Plant Health YOLOv8 API")


class Frame(BaseModel):
    image: str
    crop: str = "all"
    confidence: float = Field(default=75, ge=1, le=99)


def classify_label(label_name, selected_crop):
    """Convert one of the 22 YOLO classes into dashboard crop/status data."""

    name = label_name.lower()

    # Prefer crop identity predicted explicitly by YOLO.
    if "ampalaya" in name:
        crop = "bitter-gourd"
        crop_source = "model"
    elif "chili" in name:
        crop = "chili"
        crop_source = "model"
    elif "tomato" in name:
        crop = "tomato"
        crop_source = "model"
    elif selected_crop in CROPS:
        # Use the farmer-selected crop as context for generic health classes.
        crop = selected_crop
        crop_source = "selected"
    else:
        crop = "unknown"
        crop_source = "unknown"

    # Identify plant-health status.
    if "healthy" in name:
        status = "healthy"
    elif "wilting" in name:
        status = "wilting"
    elif any(term in name for term in (
        "pest",
        "insect bite",
        "chewed",
        "spider mites",
        "leaf miner",
    )):
        status = "pest"
    else:
        status = "disease"

    result = {
        "crop": crop,
        "status": status,
        "cropSource": crop_source,
    }

    if status != "healthy":
        result["disease"] = label_name

    return result



def looks_like_leaf(image, x1, y1, x2, y2):
    """Reject boxes that are glare, walls, sky or other non-leaf things."""
    h, w = image.shape[:2]
    if (x2 - x1) * (y2 - y1) < 0.02:
        return False
    crop = image[int(y1 * h):int(y2 * h), int(x1 * w):int(x2 * w)]
    if crop.size == 0:
        return False
    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
    hue, sat, val = hsv[..., 0], hsv[..., 1], hsv[..., 2]
    green = ((hue >= 25) & (hue <= 95) & (sat > 45) & (val > 40)).mean()
    glare = ((val > 240) & (sat < 40)).mean()
    texture = cv2.Laplacian(cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY), cv2.CV_64F).var()
    if os.getenv("LEAF_DEBUG"):
        print(f"[LEAF CHECK] green={green:.2f} glare={glare:.2f} texture={texture:.1f}", flush=True)
    return green >= GREEN_MIN and glare <= GLARE_MAX and texture >= TEXTURE_MIN

@app.post("/detect")
def detect(frame: Frame, authorization: str = Header(default="")):

    if TOKEN and authorization != f"Bearer {TOKEN}":
        raise HTTPException(
            status_code=401,
            detail="Wrong or missing token"
        )

    try:
        image_data = base64.b64decode(frame.image, validate=True)
    except (ValueError, binascii.Error):
        raise HTTPException(
            status_code=400,
            detail="Image must be valid base64"
        ) from None

    image = cv2.imdecode(
        np.frombuffer(image_data, np.uint8),
        cv2.IMREAD_COLOR
    )

    if image is None:
        raise HTTPException(
            status_code=400,
            detail="Image could not be decoded"
        )


    confidence_threshold = max(0.01, min(0.99, frame.confidence / 100))
    # Ask YOLO for candidates at the lower floor, then apply the farmer's
    # confidence setting after crop context and leaf checks are known.
    candidate_threshold = min(MIN_CONF, confidence_threshold)

    print(
        f"[YOLO DEBUG] Image: {image.shape[1]}x{image.shape[0]} | "
        f"Confidence: {frame.confidence}% | "
        f"Candidate threshold: {candidate_threshold:.2f} | "
        f"Image size: {MODEL_IMGSZ}",
        flush=True
    )

    result = model.predict(
        image,
        conf=candidate_threshold,
        imgsz=MODEL_IMGSZ,
        device="cpu",
        verbose=False
    )[0]

    print(
        f"[YOLO DEBUG] Detected boxes: "
        f"{len(result.boxes) if result.boxes is not None else 0}",
        flush=True
    )

    detections = []

    if result.boxes is not None:
        for box in result.boxes:

            class_id = int(box.cls.item())
            label_name = model.names[class_id]

            classification = classify_label(
                label_name,
                frame.crop
            )

            confidence = float(box.conf.item())
            required_confidence = confidence_threshold
            if classification["cropSource"] == "selected":
                required_confidence = max(required_confidence, SELECTED_MIN_CONF)
            if confidence < required_confidence:
                continue

            x1, y1, x2, y2 = [
                max(0.0, min(1.0, float(value)))
                for value in box.xyxyn[0].tolist()
            ]

            if x2 <= x1 or y2 <= y1:
                continue

            if not looks_like_leaf(image, x1, y1, x2, y2):
                continue

            detection = {
                **classification,
                "confidence": round(confidence * 100, 1),
                "box": [
                    x1,
                    y1,
                    x2 - x1,
                    y2 - y1
                ]
            }

            detections.append(detection)

    return {"detections": detections[:100]}


@app.get("/health")
def health():
    return {
        "ok": True,
        "model": MODEL_PATH.name,
        "classes": len(model.names),
        "device": "CPU"
    }


if __name__ == "__main__":
    uvicorn.run(
        app,
        host=HOST,
        port=PORT
    )
