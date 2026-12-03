import type { Detection } from "./types";

/**
 * The slot where your machine-learning model plugs in.
 *
 * Set MODEL_SERVER_URL (and optionally MODEL_SERVER_TOKEN) in the server environment.
 * The app sends:    POST { image: "<base64 JPEG>", crop: "all" | "tomato" | "chili" | "bitter-gourd", confidence: 50-99 }
 * The model replies: { detections: [{ crop, status, confidence (0-100), box: [x, y, width, height] (0-1, top-left), disease? }] }
 * ml/serve.py implements this contract for YOLOv8 weights.
 */
export function modelConfigured() { return !!process.env.MODEL_SERVER_URL; }

export async function runModel(imageBase64: string, crop: string, confidence: number): Promise<unknown[]> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (process.env.MODEL_SERVER_TOKEN) headers.Authorization = `Bearer ${process.env.MODEL_SERVER_TOKEN}`;
  const response = await fetch(process.env.MODEL_SERVER_URL as string, { method: "POST", headers, body: JSON.stringify({ image: imageBase64, crop, confidence }), signal: AbortSignal.timeout(10000), cache: "no-store" });
  if (!response.ok) throw new Error(`Model server answered ${response.status}`);
  const body = await response.json();
  if (!body || !Array.isArray(body.detections)) throw new Error("Model server reply has no detections array");
  return body.detections.slice(0, 100);
}

const CROPS = new Set(["tomato", "chili", "bitter-gourd", "unknown"]);
const STATUSES = new Set(["healthy", "wilting", "disease", "pest", "unknown"]);

/** Drops malformed results and marks low-confidence or not-selected crops as unknown. */
export function cleanDetections(items: unknown[], minConfidence: number, selectedCrop: string): Detection[] {
  const result: Detection[] = [];
  for (const raw of items) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const { crop, status, confidence, box } = item;
    if (typeof crop !== "string" || !CROPS.has(crop) || typeof status !== "string" || !STATUSES.has(status)) continue;
    if (typeof confidence !== "number" || !Number.isFinite(confidence) || confidence < 0 || confidence > 100) continue;
    if (!Array.isArray(box) || box.length !== 4 || !box.every(value => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1)) continue;
    const [x, y, width, height] = box as number[];
    if (width <= 0 || height <= 0 || x + width > 1.001 || y + height > 1.001) continue;
    const selectedContext = item.cropSource === "selected";
    const generic = crop === "unknown" || selectedContext;

    // Generic classes need stronger confidence to reduce false positives.
    const requiredConfidence = generic
      ? Math.max(minConfidence, 30)
      : minConfidence;

    if (selectedContext && (selectedCrop === "all" || crop !== selectedCrop)) continue;
    if (!selectedContext && crop !== "unknown" && selectedCrop !== "all" && crop !== selectedCrop) continue;

    const uncertain = status === "unknown" || confidence < requiredConfidence;

    result.push({
      crop: uncertain ? "unknown" : crop as Detection["crop"],
      status: uncertain ? "unknown" : status as Detection["status"],
      confidence: Math.round(confidence * 10) / 10,
      disease: uncertain ? undefined : typeof item.disease === "string" ? item.disease.slice(0, 100) : undefined,
      reason: uncertain
        ? (typeof item.reason === "string" ? item.reason.slice(0, 80) : confidence < requiredConfidence ? "low_confidence" : "uncertain")
        : undefined,
      box: [x, y, width, height],
    });
  }
  return result;
}
