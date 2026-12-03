"""Model server for the Verdant app, using the three trained TFLite classifiers
(bitter gourd / ampalaya, chili / sili, tomato / kamatis).

  pip install -r ml/requirements-classifiers.txt
  MODEL_SERVER_TOKEN=choose-a-secret python ml/serve_classifiers.py

Then set in the web app's environment (same contract as ml/serve.py, nothing in the UI changes):
  MODEL_SERVER_URL=http://<this server>:8001/detect
  MODEL_SERVER_TOKEN=<the same secret>

Request:  POST /detect  { "image": "<base64 JPEG>", "crop": "all" | "tomato" | "chili" | "bitter-gourd", "confidence": 75 }
Response: { "detections": [{ "crop", "status", "confidence", "disease"?, "box" }] }

How it works
- Each model is a MobileNetV2 classifier: input 224x224 RGB, raw 0-255 pixels (preprocessing is inside the model),
  output = softmax over the classes listed in ml/models/*_labels.json.
- Select the crop in the live view to run only that crop's model. The app applies
  its confidence threshold after the server responds. If the frame fails the
  green-pixel check or the model confidence is low, the answer is "unknown".
  With "all crops" selected, the pipeline still guesses by comparing separate
  model scores; that guess is experimental and should not be treated as verified.
- The leaf check and crop recognition are simple rules, not trained models. They can be wrong.
- A classifier looks at the whole picture, so the box is the whole frame. It does not point at the diseased spot.
- ml/models/labels_map.json turns each class name into the app's status (healthy / disease / pest) and finding name.
"""
import base64
import io
import json
import os
import threading
from pathlib import Path

import numpy as np
import uvicorn
from fastapi import FastAPI, Header, HTTPException
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel

from pipeline import FULL_FRAME_BOX, run_pipeline


def load_interpreter(path: str):
    try:  # smallest runtime first, full TensorFlow last
        from ai_edge_litert.interpreter import Interpreter
    except ImportError:
        try:
            from tflite_runtime.interpreter import Interpreter
        except ImportError:
            from tensorflow.lite import Interpreter  # type: ignore
    return Interpreter(model_path=path)

MODELS_DIR = Path(os.getenv("MODELS_DIR", Path(__file__).parent / "models"))
TOKEN = os.getenv("MODEL_SERVER_TOKEN", "")
IMG_SIZE = (224, 224)


class CropModel:
    def __init__(self, crop: str, spec: dict):
        self.crop = crop
        self.labels = json.loads((MODELS_DIR / spec["labels"]).read_text(encoding="utf-8"))
        self.classes = spec["classes"]
        missing = [name for name in self.labels if name not in self.classes]
        if missing:
            raise SystemExit(f"{crop}: classes missing in labels_map.json: {missing}")
        self.interpreter = load_interpreter(str(MODELS_DIR / spec["model"]))
        self.interpreter.allocate_tensors()
        self.inp = self.interpreter.get_input_details()[0]
        self.out = self.interpreter.get_output_details()[0]
        if tuple(self.inp["shape"][1:]) != (224, 224, 3):
            raise SystemExit(f"{crop}: expected a 224x224x3 input, got {self.inp['shape']}")
        if int(self.out["shape"][-1]) != len(self.labels):
            raise SystemExit(f"{crop}: model has {self.out['shape'][-1]} outputs but {len(self.labels)} labels")
        self.lock = threading.Lock()  # one interpreter cannot run two images at once

    def predict(self, pixels: np.ndarray):
        with self.lock:
            self.interpreter.set_tensor(self.inp["index"], pixels)
            self.interpreter.invoke()
            probs = self.interpreter.get_tensor(self.out["index"])[0].astype("float64")
        total = probs.sum()
        if total > 0 and abs(total - 1.0) > 0.01:  # in case a model ever returns raw scores
            e = np.exp(probs - probs.max())
            probs = e / e.sum()
        top = int(np.argmax(probs))
        ranked = np.partition(probs, -2) if len(probs) > 1 else probs
        class_margin = float(ranked[-1] - ranked[-2]) * 100 if len(probs) > 1 else 100.0
        info = self.classes[self.labels[top]]
        result = {
            "crop": self.crop,
            "status": info["status"],
            "confidence": round(float(probs[top]) * 100, 1),
            "class_margin": round(class_margin, 1),
            "class_name": self.labels[top],
            "box": FULL_FRAME_BOX,
        }
        if info.get("disease"):
            result["disease"] = info["disease"]
        return result


spec_map = json.loads((MODELS_DIR / "labels_map.json").read_text(encoding="utf-8"))
MODELS = {crop: CropModel(crop, spec) for crop, spec in spec_map.items()}
app = FastAPI(title="Verdant classifier server")


class Frame(BaseModel):
    image: str
    crop: str = "all"
    confidence: float = 75


@app.post("/detect")
def detect(frame: Frame, authorization: str = Header(default="")):
    if TOKEN and authorization != f"Bearer {TOKEN}":
        raise HTTPException(status_code=401, detail="Wrong or missing token")
    if frame.crop not in ("all", *MODELS):
        raise HTTPException(status_code=400, detail="crop must be all, tomato, chili, or bitter-gourd")
    # Image acquisition
    try:
        data = base64.b64decode(frame.image, validate=True)
        picture = Image.open(io.BytesIO(data)).convert("RGB").resize(IMG_SIZE, Image.BILINEAR)
    except (ValueError, UnidentifiedImageError, OSError):
        raise HTTPException(status_code=400, detail="image must be a base64 JPEG") from None
    rgb = np.asarray(picture, dtype=np.uint8)
    # Leaf detection -> crop recognition -> crop model -> confidence check (see ml/pipeline.py)
    detection, stages = run_pipeline(rgb, rgb.astype(np.float32)[None], MODELS, frame.crop)
    return {"detections": [detection], "stages": stages}


@app.get("/health")
def health():
    return {"ok": True, "models": {crop: spec_map[crop]["model"] for crop in MODELS}}


if __name__ == "__main__":
    uvicorn.run(app, host=os.getenv("HOST", "0.0.0.0"), port=int(os.getenv("PORT", "8001")))
